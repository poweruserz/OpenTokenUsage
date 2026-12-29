import { useState, useEffect, useCallback, useRef } from "react"
import { getVersion } from "@tauri-apps/api/app"
import { invoke, isTauri } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"
import { check, type Update } from "@tauri-apps/plugin-updater"
import { relaunch } from "@tauri-apps/plugin-process"
import { isPermissionGranted, requestPermission } from "@tauri-apps/plugin-notification"
import { t } from "@/lib/i18n"
import {
  loadAlertSettings,
  loadUpdateNotifiedVersion,
  loadUpdateRelaunchVersion,
  saveUpdateNotifiedVersion,
  saveUpdateRelaunchVersion,
} from "@/lib/settings"

export type UpdateStatus =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "up-to-date" }
  | { status: "downloading"; progress: number } // 0-100, or -1 if indeterminate
  | { status: "installing" }
  | { status: "ready" }
  | { status: "error"; message: string }

const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000

// The quiet installer (tauri.conf.json) shows no window and closes the app; the app it starts
// opens the panel again, so the update doesn't look like a crash. A failed install leaves the old
// version running, which only clears the mark. True when this start is the updated version's first.
async function reopenPanelAfterUpdate(): Promise<boolean> {
  const version = await loadUpdateRelaunchVersion()
  if (version === null) return false
  await saveUpdateRelaunchVersion(null)
  if (version !== (await getVersion())) return false
  try {
    await invoke("show_panel")
  } catch (error) {
    console.error(error)
  }
  return true
}

// Once per version, saved before it's sent: the 15-minute checks, a restart that downloads the same
// update again, or a denied permission never bring it back. The toast is silent, so the sound picked
// for usage alerts plays with it (the host skips "none" and Do Not Disturb), as for those alerts.
async function notifyUpdateReady(version: string) {
  if ((await loadUpdateNotifiedVersion()) === version) return
  await saveUpdateNotifiedVersion(version)
  let granted = await isPermissionGranted()
  if (!granted) granted = (await requestPermission()) === "granted"
  if (!granted) return
  await invoke("show_update_toast", {
    version,
    title: t("alert.update.title", { version }),
    install: t("alert.update.install"),
    learnMore: t("alert.update.learnMore"),
  })
  const { sound } = await loadAlertSettings()
  await invoke("play_alert_sound", { sound, preview: false })
}

/** Checks and downloads go through the proxy set in Settings (`config.rs`), as provider requests do. */
async function updateCheckOptions(): Promise<{ proxy: string } | undefined> {
  try {
    const setting = await invoke<{ enabled: boolean; url: string } | undefined>("get_proxy_setting")
    return setting?.enabled && setting.url ? { proxy: setting.url } : undefined
  } catch {
    return undefined
  }
}

interface UseAppUpdateReturn {
  updateStatus: UpdateStatus
  triggerInstall: () => void
  checkForUpdates: () => void
  /** This start is the first as the version an in-app update installed; null until that's known. */
  afterUpdate: boolean | null
}

export function useAppUpdate(): UseAppUpdateReturn {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ status: "idle" })
  const [afterUpdate, setAfterUpdate] = useState<boolean | null>(null)
  const statusRef = useRef<UpdateStatus>({ status: "idle" })
  const updateRef = useRef<Update | null>(null)
  const mountedRef = useRef(true)
  const inFlightRef = useRef({ checking: false, downloading: false, installing: false })
  const upToDateTimeoutRef = useRef<number | null>(null)

  const setStatus = useCallback((next: UpdateStatus) => {
    statusRef.current = next
    if (!mountedRef.current) return
    setUpdateStatus(next)
  }, [])

  const checkForUpdates = useCallback(async () => {
    if (!isTauri()) return
    if (inFlightRef.current.checking || inFlightRef.current.downloading || inFlightRef.current.installing) return
    if (statusRef.current.status === "ready") return

    // Clear any pending up-to-date timeout
    if (upToDateTimeoutRef.current !== null) {
      clearTimeout(upToDateTimeoutRef.current)
      upToDateTimeoutRef.current = null
    }
    inFlightRef.current.checking = true
    setStatus({ status: "checking" })
    try {
      const update = await check(await updateCheckOptions())
      inFlightRef.current.checking = false
      if (!mountedRef.current) return
      if (!update) {
        setStatus({ status: "up-to-date" })
        upToDateTimeoutRef.current = window.setTimeout(() => {
          upToDateTimeoutRef.current = null
          if (mountedRef.current) setStatus({ status: "idle" })
        }, 3000)
        return
      }
      if (update) {
        updateRef.current = update
        inFlightRef.current.downloading = true
        setStatus({ status: "downloading", progress: -1 })

        let totalBytes: number | null = null
        let downloadedBytes = 0

        try {
          await update.download((event) => {
            if (!mountedRef.current) return
            if (event.event === "Started") {
              totalBytes = event.data.contentLength ?? null
              downloadedBytes = 0
              setStatus({
                status: "downloading",
                progress: totalBytes ? 0 : -1,
              })
            } else if (event.event === "Progress") {
              downloadedBytes += event.data.chunkLength
              if (totalBytes && totalBytes > 0) {
                const pct = Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
                setStatus({ status: "downloading", progress: pct })
              }
            } else if (event.event === "Finished") {
              setStatus({ status: "ready" })
            }
          })
          setStatus({ status: "ready" })
          notifyUpdateReady(update.version).catch(console.error)
        } catch (err) {
          console.error("Update download failed:", err)
          setStatus({ status: "error", message: "Download failed" })
        } finally {
          inFlightRef.current.downloading = false
        }
      }
    } catch (err) {
      inFlightRef.current.checking = false
      if (!mountedRef.current) return
      console.error("Update check failed:", err)
      setStatus({ status: "error", message: "Update check failed" })
    }
  }, [setStatus])

  useEffect(() => {
    if (!isTauri()) return
    reopenPanelAfterUpdate().then(setAfterUpdate, (error) => {
      console.error(error)
      setAfterUpdate(false)
    })
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void checkForUpdates()

    // Each check downloads latest.json; the downloads badge (PowerUserZ/PowerUserZ profile-assets.yml)
    // counts only the .exe and .msi assets, so checking often doesn't inflate it.
    const intervalId = setInterval(() => {
      void checkForUpdates()
    }, UPDATE_CHECK_INTERVAL_MS)

    return () => {
      mountedRef.current = false
      clearInterval(intervalId)
      if (upToDateTimeoutRef.current !== null) {
        clearTimeout(upToDateTimeoutRef.current)
      }
    }
  }, [checkForUpdates])

  const triggerInstall = useCallback(async () => {
    const update = updateRef.current
    if (!update) return
    if (statusRef.current.status !== "ready") return
    if (inFlightRef.current.installing || inFlightRef.current.downloading) return

    try {
      inFlightRef.current.installing = true
      setStatus({ status: "installing" })
      // Saved to disk before install() exits the app; failing to save must not block the update.
      await saveUpdateRelaunchVersion(update.version).catch(console.error)
      await update.install()
      await relaunch()
      setStatus({ status: "idle" })
    } catch (err) {
      console.error("Update install failed:", err)
      setStatus({ status: "error", message: "Install failed" })
    } finally {
      inFlightRef.current.installing = false
    }
  }, [setStatus])

  // "Update now" on the notification.
  useEffect(() => {
    if (!isTauri()) return
    const unlisten = listen("update:install", () => void triggerInstall())
    return () => void unlisten.then((stop) => stop()).catch(() => {})
  }, [triggerInstall])

  return { updateStatus, triggerInstall, checkForUpdates, afterUpdate }
}
