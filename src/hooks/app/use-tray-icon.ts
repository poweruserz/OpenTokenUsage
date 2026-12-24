import { useCallback, useEffect, useRef, useState } from "react"
import { resolveResource } from "@tauri-apps/api/path"
import { TrayIcon } from "@tauri-apps/api/tray"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"
import type { PluginMeta } from "@/lib/plugin-types"
import type { DisplayMode, MenubarIconStyle, PluginSettings } from "@/lib/settings"
import { getEnabledPluginIds, isPerProviderTrayStyle } from "@/lib/settings"
import { getTrayIconSizePx, renderTrayBarsIcon } from "@/lib/tray-bars-icon"
import {
  findTightestLimit,
  getTrayPrimaryBars,
  TRAY_PACE_COLOR,
  trayPercentTextColor,
  type TrayPrimaryBar,
} from "@/lib/tray-primary-progress"
import { formatTrayPercentText, formatTrayTooltip } from "@/lib/tray-tooltip"
import type { PluginState } from "@/hooks/app/types"
import { isAppTrayIconHidden } from "@/hooks/app/use-provider-tray-icons"
import { formatTokenRate, useTokenRateStore } from "@/hooks/app/use-agent-activity"
import { getLocale } from "@/lib/i18n"
import { useAppPreferencesStore } from "@/stores/app-preferences-store"
import { anyStaleSince, formatRelativeTime } from "@/lib/stale"

type TrayUpdateReason = "probe" | "settings" | "init"

const PACE_REDRAW_MS = 5 * 60 * 1000

type UseTrayIconArgs = {
  pluginsMeta: PluginMeta[]
  pluginSettings: PluginSettings | null
  pluginStates: Record<string, PluginState>
  displayMode: DisplayMode
  menubarIconStyle: MenubarIconStyle
  trayProvider: string
  trayMetric: string
  trayPercentColor: string
  themeMode: string
  activeView: string
  /** The screen is shared ("Hide from screen sharing"): no usage in the hover text either. */
  sharing?: boolean
}

export type TraySettingsPreview = {
  bars: TrayPrimaryBar[]
  providerBars: TrayPrimaryBar[]
  providerIconUrl?: string
  providerPercentText: string
}

const EMPTY_TRAY_SETTINGS_PREVIEW: TraySettingsPreview = {
  bars: [],
  providerBars: [],
  providerPercentText: "--%",
}

function isSameTraySettingsPreview(a: TraySettingsPreview, b: TraySettingsPreview): boolean {
  if (a.providerIconUrl !== b.providerIconUrl) return false
  if (a.providerPercentText !== b.providerPercentText) return false
  if (a.bars.length !== b.bars.length) return false
  if (a.providerBars.length !== b.providerBars.length) return false
  for (let i = 0; i < a.bars.length; i += 1) {
    if (a.bars[i]?.id !== b.bars[i]?.id) return false
    if (a.bars[i]?.fraction !== b.bars[i]?.fraction) return false
  }
  for (let i = 0; i < a.providerBars.length; i += 1) {
    if (a.providerBars[i]?.id !== b.providerBars[i]?.id) return false
    if (a.providerBars[i]?.fraction !== b.providerBars[i]?.fraction) return false
  }
  return true
}

export function useTrayIcon({
  pluginsMeta,
  pluginSettings,
  pluginStates,
  displayMode,
  menubarIconStyle,
  trayProvider,
  trayMetric,
  trayPercentColor,
  themeMode,
  activeView,
  sharing = false,
}: UseTrayIconArgs) {
  const trayRef = useRef<TrayIcon | null>(null)
  const trayGaugeIconPathRef = useRef<string | null>(null)
  const trayUpdateTimerRef = useRef<number | null>(null)
  const trayUpdatePendingRef = useRef(false)
  const trayUpdateQueuedRef = useRef(false)
  const [trayReady, setTrayReady] = useState(false)
  const [traySettingsPreview, setTraySettingsPreview] = useState<TraySettingsPreview>(
    EMPTY_TRAY_SETTINGS_PREVIEW
  )

  const pluginsMetaRef = useRef(pluginsMeta)
  const pluginSettingsRef = useRef(pluginSettings)
  const pluginStatesRef = useRef(pluginStates)
  const displayModeRef = useRef(displayMode)
  const menubarIconStyleRef = useRef(menubarIconStyle)
  const trayProviderRef = useRef(trayProvider)
  const trayMetricRef = useRef(trayMetric)
  const trayPercentColorRef = useRef(trayPercentColor)
  const taskbarIsLightRef = useRef(false)
  const activeViewRef = useRef(activeView)
  const lastTrayProviderIdRef = useRef<string | null>(null)

  useEffect(() => {
    pluginsMetaRef.current = pluginsMeta
  }, [pluginsMeta])

  useEffect(() => {
    pluginSettingsRef.current = pluginSettings
  }, [pluginSettings])

  useEffect(() => {
    pluginStatesRef.current = pluginStates
  }, [pluginStates])

  useEffect(() => {
    displayModeRef.current = displayMode
  }, [displayMode])

  useEffect(() => {
    menubarIconStyleRef.current = menubarIconStyle
  }, [menubarIconStyle])

  useEffect(() => {
    trayProviderRef.current = trayProvider
  }, [trayProvider])

  useEffect(() => {
    trayMetricRef.current = trayMetric
  }, [trayMetric])

  useEffect(() => {
    trayPercentColorRef.current = trayPercentColor
  }, [trayPercentColor])

  const paceWorkdays = useAppPreferencesStore((state) => state.paceWorkdays)
  const paceWorkdaysRef = useRef(paceWorkdays)
  useEffect(() => {
    paceWorkdaysRef.current = paceWorkdays
  }, [paceWorkdays])



  useEffect(() => {
    activeViewRef.current = activeView
  }, [activeView])

  const sharingRef = useRef(sharing)
  useEffect(() => {
    sharingRef.current = sharing
  }, [sharing])

  const scheduleTrayIconUpdate = useCallback((
    _reason: TrayUpdateReason,
    delayMs = 0,
  ) => {
    if (trayUpdateTimerRef.current !== null) {
      window.clearTimeout(trayUpdateTimerRef.current)
      trayUpdateTimerRef.current = null
    }

    trayUpdateTimerRef.current = window.setTimeout(() => {
      trayUpdateTimerRef.current = null
      if (trayUpdatePendingRef.current) {
        trayUpdateQueuedRef.current = true
        return
      }
      trayUpdatePendingRef.current = true

      const finalizeUpdate = () => {
        trayUpdatePendingRef.current = false
        if (!trayUpdateQueuedRef.current) return
        trayUpdateQueuedRef.current = false
        scheduleTrayIconUpdate("probe", 0)
      }

      const tray = trayRef.current
      if (!tray) {
        finalizeUpdate()
        return
      }

      const maybeSetTitle = (tray as TrayIcon & { setTitle?: (value: string) => Promise<void> }).setTitle
      const setTitleFn =
        typeof maybeSetTitle === "function" ? (value: string) => maybeSetTitle.call(tray, value) : null
      const setTrayTitle = (title: string) => {
        if (setTitleFn) {
          return setTitleFn(title)
        }
        return Promise.resolve()
      }

      const maybeSetTooltip = (tray as TrayIcon & { setTooltip?: (value: string) => Promise<void> }).setTooltip
      const setTooltipFn =
        typeof maybeSetTooltip === "function" ? (value: string) => maybeSetTooltip.call(tray, value) : null
      const setTrayTooltip = (tooltip: string) => {
        if (setTooltipFn) {
          return setTooltipFn(tooltip)
        }
        return Promise.resolve()
      }

      const restoreGaugeIcon = (tooltip = "OpenTokenUsage") => {
        if (isAppTrayIconHidden()) {
          finalizeUpdate()
          return
        }
        const gaugePath = trayGaugeIconPathRef.current
        if (gaugePath) {
          Promise.all([
            tray.setIcon(gaugePath),
            setTrayTitle(""),
            setTrayTooltip(tooltip),
          ])
            .catch((e) => {
              console.error("Failed to restore tray gauge icon:", e)
            })
            .finally(() => {
              finalizeUpdate()
            })
        } else {
          finalizeUpdate()
        }
      }

      const currentSettings = pluginSettingsRef.current
      if (!currentSettings) {
        setTraySettingsPreview(EMPTY_TRAY_SETTINGS_PREVIEW)
        restoreGaugeIcon()
        return
      }

      const enabledPluginIds = getEnabledPluginIds(currentSettings)
      if (enabledPluginIds.length === 0) {
        setTraySettingsPreview(EMPTY_TRAY_SETTINGS_PREVIEW)
        restoreGaugeIcon()
        return
      }

      // The icon sits on the taskbar, so its color follows the taskbar theme, not the app theme.
      const trayIconColor = taskbarIsLightRef.current ? "black" : "white"

      const style = menubarIconStyleRef.current
      const sizePx = getTrayIconSizePx(window.devicePixelRatio)
      const nextActiveView = activeViewRef.current
      const activeProviderId =
        nextActiveView !== "home" && nextActiveView !== "settings" ? nextActiveView : null

      const trayProviderSetting = trayProviderRef.current
      const trayMetricSetting = trayMetricRef.current

      // One Metric setting drives every style (bars, percent, tooltip). "Weekly" also falls back to a
      // provider's declared weekly line when it isn't literally labelled "Weekly".
      const preferredMetric = trayMetricSetting !== "auto" ? trayMetricSetting : undefined
      const preferWeekly = trayMetricSetting === "Weekly"

      const tightest = trayProviderSetting === "tightest"
        ? findTightestLimit({
            pluginsMeta: pluginsMetaRef.current,
            pluginSettings: currentSettings,
            pluginStates: pluginStatesRef.current,
            metric: preferredMetric,
          })
        : null

      let trayProviderId: string | null = null
      if (tightest) {
        trayProviderId = tightest.pluginId
      } else if (trayProviderSetting !== "auto" && enabledPluginIds.includes(trayProviderSetting)) {
        trayProviderId = trayProviderSetting
      } else if (activeProviderId && enabledPluginIds.includes(activeProviderId)) {
        trayProviderId = activeProviderId
      } else if (
        lastTrayProviderIdRef.current &&
        enabledPluginIds.includes(lastTrayProviderIdRef.current)
      ) {
        trayProviderId = lastTrayProviderIdRef.current
      } else {
        trayProviderId = enabledPluginIds[0] ?? null
      }

      const barsForPreview = getTrayPrimaryBars({
        pluginsMeta: pluginsMetaRef.current,
        pluginSettings: currentSettings,
        pluginStates: pluginStatesRef.current,
        maxBars: 4,
        displayMode: displayModeRef.current,
        preferredMetric,
        preferWeekly,
      })

      const providerBars = trayProviderId
        ? getTrayPrimaryBars({
            pluginsMeta: pluginsMetaRef.current,
            pluginSettings: currentSettings,
            pluginStates: pluginStatesRef.current,
            maxBars: 1,
            displayMode: displayModeRef.current,
            pluginId: trayProviderId,
            preferredMetric: tightest?.label ?? preferredMetric,
            preferWeekly,
            workdays: paceWorkdaysRef.current,
          })
        : []

      const providerIconUrl = trayProviderId
        ? pluginsMetaRef.current.find((plugin) => plugin.id === trayProviderId)?.iconUrl
        : undefined
      const providerPercentText = formatTrayPercentText(providerBars[0]?.fraction)

      const nextPreview: TraySettingsPreview = {
        bars: barsForPreview,
        providerBars,
        providerIconUrl,
        providerPercentText,
      }
      setTraySettingsPreview((prev) =>
        isSameTraySettingsPreview(prev, nextPreview) ? prev : nextPreview
      )

      const tooltipBars = getTrayPrimaryBars({
        pluginsMeta: pluginsMetaRef.current,
        pluginSettings: currentSettings,
        pluginStates: pluginStatesRef.current,
        maxBars: 20, // Show more in tooltip
        displayMode: displayModeRef.current,
        preferredMetric,
        preferWeekly,
      })
      // Live token rates (Settings → the strip and widgets' look), one line per shown card that has one.
      const rateLines = Object.entries(useTokenRateStore.getState().rates).flatMap(([id, rate]) => {
        const name = pluginsMetaRef.current.find((meta) => meta.id === id)?.name
        return name && enabledPluginIds.includes(id) ? [`${name}: ${formatTokenRate(rate, getLocale())}`] : []
      })
      const tooltip = [formatTrayTooltip(tooltipBars, pluginsMetaRef.current, preferWeekly), ...rateLines].join("\n")
      const updateTooltip = () => setTrayTooltip(tooltip)

      if (isPerProviderTrayStyle(style) || isAppTrayIconHidden()) {
        // This icon is hidden (a hidden tray icon rejects new images); use-provider-tray-icons.ts
        // draws the per-provider icons and asks for a redraw once this one is back.
        finalizeUpdate()
        return
      }

      if (style === "icon") {
        // The app logo is full color, so one icon works on light and dark taskbars. The strip sets
        // this style, so its live rates go in the hover text here too (not while the screen is shared).
        // The age of old values too: the strip fades them but has no hover text. By provider, not by
        // value: the strip can show other lines than the tray's metric.
        const nowMs = Date.now()
        const ageLines = enabledPluginIds.flatMap((id) => {
          const at = anyStaleSince(pluginStatesRef.current[id], nowMs)
          const name = pluginsMetaRef.current.find((meta) => meta.id === id)?.name
          return at !== undefined && name ? [`${name}: ${formatRelativeTime(nowMs - at)}`] : []
        })
        restoreGaugeIcon(
          sharingRef.current
            ? "OpenTokenUsage"
            : ["OpenTokenUsage", ...ageLines, ...rateLines].join("\n")
        )
        return
      }

      if (style === "bars") {
        renderTrayBarsIcon({
          bars: barsForPreview,
          sizePx,
          style: "bars",
          iconColor: trayIconColor,
        })
          .then(async (img) => {
            await tray.setIcon(img)
            await setTrayTitle("")
            await updateTooltip()
          })
          .catch((e) => {
            console.error("Failed to update tray icon:", e)
          })
          .finally(() => {
            finalizeUpdate()
          })
        return
      }

      if (!trayProviderId) {
        restoreGaugeIcon()
        return
      }
      lastTrayProviderIdRef.current = trayProviderId

      // "percent" style: just number in a square icon (no "%" — doesn't fit)
      const percentNumber = providerPercentText.replace(/%$/, "")
      renderTrayBarsIcon({
        bars: providerBars,
        sizePx,
        style: "percent",
        percentText: percentNumber,
        iconColor: trayIconColor,
        textColor: trayPercentTextColor(trayPercentColorRef.current, providerBars[0]?.pace, taskbarIsLightRef.current),
      })
        .then(async (img) => {
          await tray.setIcon(img)
          await setTrayTitle("")
          await updateTooltip()
        })
        .catch((e) => {
          console.error("Failed to update tray icon:", e)
        })
        .finally(() => {
          finalizeUpdate()
        })
    }, delayMs)
  }, [])

  const trayInitializedRef = useRef(false)
  useEffect(() => {
    if (trayInitializedRef.current) return
    let cancelled = false

    ;(async () => {
      try {
        const tray = await TrayIcon.getById("tray")
        if (cancelled) return
        trayRef.current = tray
        trayInitializedRef.current = true

        try {
          trayGaugeIconPathRef.current = await resolveResource("icons/tray-icon.png")
        } catch (e) {
          console.error("Failed to resolve tray gauge icon resource:", e)
        }

        if (cancelled) return
        setTrayReady(true)
      } catch (e) {
        console.error("Failed to load tray icon handle:", e)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!trayReady) return
    if (!pluginSettings) return
    if (pluginsMeta.length === 0) return
    scheduleTrayIconUpdate("init", 0)
  }, [pluginsMeta.length, pluginSettings, scheduleTrayIconUpdate, trayReady])

  useEffect(() => {
    if (!trayReady) return
    scheduleTrayIconUpdate("settings", 0)
  }, [activeView, menubarIconStyle, paceWorkdays, sharing, scheduleTrayIconUpdate, trayReady])

  // Pace moves with time, not only with usage: redraw a pace-colored number between probes.
  useEffect(() => {
    if (!trayReady || menubarIconStyle !== "percent" || trayPercentColor !== TRAY_PACE_COLOR) return
    const timer = window.setInterval(() => scheduleTrayIconUpdate("settings", 0), PACE_REDRAW_MS)
    return () => window.clearInterval(timer)
  }, [menubarIconStyle, scheduleTrayIconUpdate, trayPercentColor, trayReady])

  // Taskbar theme drives the icon color; re-read it when Windows switches light/dark (the host's
  // "taskbar:theme"), when the app theme changes, and whenever the panel is focused.
  useEffect(() => {
    if (!trayReady) return
    const refresh = () => {
      invoke<boolean>("get_taskbar_is_light")
        .then((isLight) => {
          if (taskbarIsLightRef.current === isLight) return
          taskbarIsLightRef.current = isLight
          scheduleTrayIconUpdate("settings", 0)
        })
        .catch((error) => console.error("Failed to read taskbar theme:", error))
    }
    refresh()
    window.addEventListener("focus", refresh)
    const unlisten = listen("taskbar:theme", refresh)
    return () => {
      window.removeEventListener("focus", refresh)
      void unlisten.then((stop) => stop()).catch(() => {})
    }
  }, [themeMode, scheduleTrayIconUpdate, trayReady])

  useEffect(() => {
    return () => {
      if (trayUpdateTimerRef.current !== null) {
        window.clearTimeout(trayUpdateTimerRef.current)
        trayUpdateTimerRef.current = null
      }
      trayUpdatePendingRef.current = false
      trayUpdateQueuedRef.current = false
    }
  }, [])

  return {
    scheduleTrayIconUpdate,
    traySettingsPreview,
  }
}
