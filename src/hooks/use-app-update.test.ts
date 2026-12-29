import { renderHook, act } from "@testing-library/react"
import { describe, expect, it, vi, beforeEach, afterAll } from "vitest"

const {
  checkMock, relaunchMock, invokeMock, getVersionMock, loadRelaunchMock, saveRelaunchMock,
  loadNotifiedMock, saveNotifiedMock, grantedMock, requestPermissionMock, listenMock,
  loadAlertSettingsMock,
} = vi.hoisted(() => ({
  loadAlertSettingsMock: vi.fn(),
  checkMock: vi.fn(),
  relaunchMock: vi.fn(),
  invokeMock: vi.fn(),
  getVersionMock: vi.fn(),
  loadRelaunchMock: vi.fn(),
  saveRelaunchMock: vi.fn(),
  loadNotifiedMock: vi.fn(),
  saveNotifiedMock: vi.fn(),
  grantedMock: vi.fn(),
  requestPermissionMock: vi.fn(),
  listenMock: vi.fn(),
}))

vi.mock("@tauri-apps/plugin-notification", () => ({
  isPermissionGranted: grantedMock,
  requestPermission: requestPermissionMock,
}))

vi.mock("@tauri-apps/api/event", () => ({ listen: listenMock }))

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: checkMock,
}))

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: relaunchMock,
}))

vi.mock("@tauri-apps/api/core", async () => ({
  ...(await vi.importActual<typeof import("@tauri-apps/api/core")>("@tauri-apps/api/core")),
  invoke: invokeMock,
}))

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: getVersionMock,
}))

vi.mock("@/lib/settings", () => ({
  loadAlertSettings: loadAlertSettingsMock,
  loadUpdateRelaunchVersion: loadRelaunchMock,
  saveUpdateRelaunchVersion: saveRelaunchMock,
  loadUpdateNotifiedVersion: loadNotifiedMock,
  saveUpdateNotifiedVersion: saveNotifiedMock,
}))

import { useAppUpdate } from "@/hooks/use-app-update"

declare global {
  // eslint-disable-next-line no-var
  var isTauri: boolean | undefined
}

const toasts = () => invokeMock.mock.calls.filter(([command]) => command === "show_update_toast")

describe("useAppUpdate", () => {
  const originalIsTauri = globalThis.isTauri

  beforeEach(() => {
    checkMock.mockReset()
    relaunchMock.mockReset()
    invokeMock.mockReset()
    getVersionMock.mockReset()
    loadRelaunchMock.mockReset().mockResolvedValue(null)
    saveRelaunchMock.mockReset().mockResolvedValue(undefined)
    loadNotifiedMock.mockReset().mockResolvedValue(null)
    saveNotifiedMock.mockReset().mockResolvedValue(undefined)
    grantedMock.mockReset().mockResolvedValue(true)
    requestPermissionMock.mockReset().mockResolvedValue("granted")
    listenMock.mockReset().mockResolvedValue(() => {})
    loadAlertSettingsMock.mockReset().mockResolvedValue({ levels: [80, 95], sound: "windows", customSoundName: null })
    // `@tauri-apps/api/core` considers `globalThis.isTauri` the runtime flag.
    globalThis.isTauri = true
  })

  afterAll(() => {
    if (originalIsTauri === undefined) {
      delete globalThis.isTauri
    } else {
      globalThis.isTauri = originalIsTauri
    }
  })

  it("starts checking on mount", async () => {
    checkMock.mockReturnValue(new Promise(() => {})) // never resolves
    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual({ status: "checking" })
  })

  it("checks again every 15 minutes", async () => {
    vi.useFakeTimers()
    checkMock.mockResolvedValue(null)
    renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    expect(checkMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      vi.advanceTimersByTime(15 * 60 * 1000 - 1)
    })
    expect(checkMock).toHaveBeenCalledTimes(1)
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(checkMock).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it("stays idle when not running in Tauri", async () => {
    globalThis.isTauri = false

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())

    expect(checkMock).not.toHaveBeenCalled()
    expect(result.current.updateStatus).toEqual({ status: "idle" })
  })

  it("ignores a manual re-check while a check is already in flight", async () => {
    let resolveCheck: ((value: null) => void) | undefined
    checkMock.mockReturnValue(new Promise<null>((resolve) => { resolveCheck = resolve }))

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual({ status: "checking" })

    await act(() => result.current.checkForUpdates())
    expect(checkMock).toHaveBeenCalledTimes(1)

    resolveCheck?.(null)
    await act(() => Promise.resolve())
  })

  it("clears a pending up-to-date timeout on re-check", async () => {
    vi.useFakeTimers()
    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout")

    // First check: no update -> schedules up-to-date timeout.
    checkMock.mockResolvedValueOnce(null)
    // Second check: hang so we can observe "checking".
    let resolveSecond: ((value: null) => void) | undefined
    checkMock.mockReturnValueOnce(new Promise<null>((resolve) => { resolveSecond = resolve }))

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual({ status: "up-to-date" })

    act(() => { void result.current.checkForUpdates() })
    await act(() => Promise.resolve())
    expect(clearTimeoutSpy).toHaveBeenCalled()
    expect(result.current.updateStatus).toEqual({ status: "checking" })

    // Cleanup: resolve second check so the hook can settle.
    resolveSecond?.(null)
    await act(() => Promise.resolve())

    clearTimeoutSpy.mockRestore()
    vi.useRealTimers()
  })

  it("auto-downloads when update is available and transitions to ready", async () => {
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Started", data: { contentLength: 1000 } })
      onEvent({ event: "Progress", data: { chunkLength: 500 } })
      onEvent({ event: "Progress", data: { chunkLength: 500 } })
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve()) // extra tick for download to complete

    expect(downloadMock).toHaveBeenCalled()
    expect(result.current.updateStatus).toEqual({ status: "ready" })
  })

  it("does not check again when already ready", async () => {
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus.status).toBe("ready")

    checkMock.mockClear()
    await act(() => result.current.checkForUpdates())
    expect(checkMock).not.toHaveBeenCalled()
  })

  it("shows up-to-date then returns to idle when check returns null", async () => {
    vi.useFakeTimers()
    checkMock.mockResolvedValue(null)
    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual({ status: "up-to-date" })
    await act(async () => {
      vi.advanceTimersByTime(3000)
    })
    expect(result.current.updateStatus).toEqual({ status: "idle" })
    vi.useRealTimers()
  })

  it("transitions to error when check throws", async () => {
    checkMock.mockRejectedValue(new Error("network error"))
    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual({ status: "error", message: "Update check failed" })
  })

  it("reports indeterminate progress when content length is unknown", async () => {
    let resolveDownload: (() => void) | null = null
    const downloadMock = vi.fn((onEvent: (event: any) => void) => {
      onEvent({ event: "Started", data: { contentLength: null } })
      return new Promise<void>((resolve) => { resolveDownload = resolve })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())

    expect(result.current.updateStatus).toEqual({ status: "downloading", progress: -1 })

    // Clean up: resolve the download
    await act(async () => { resolveDownload?.() })
  })

  it("ignores progress chunks when total content length is unknown", async () => {
    let resolveDownload: (() => void) | null = null
    const downloadMock = vi.fn((onEvent: (event: any) => void) => {
      onEvent({ event: "Started", data: { contentLength: null } })
      onEvent({ event: "Progress", data: { chunkLength: 500 } })
      return new Promise<void>((resolve) => { resolveDownload = resolve })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())

    expect(result.current.updateStatus).toEqual({ status: "downloading", progress: -1 })

    await act(async () => { resolveDownload?.() })
  })

  it("transitions to error on download failure", async () => {
    const downloadMock = vi.fn().mockRejectedValue(new Error("download failed"))
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve()) // extra tick for error to propagate

    expect(result.current.updateStatus).toEqual({ status: "error", message: "Download failed" })
  })

  it("installs and relaunches when ready", async () => {
    const installMock = vi.fn().mockResolvedValue(undefined)
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    relaunchMock.mockResolvedValue(undefined)
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: installMock })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve()) // wait for download to complete
    expect(result.current.updateStatus.status).toBe("ready")

    await act(() => result.current.triggerInstall())
    expect(saveRelaunchMock).toHaveBeenCalledWith("1.0.0")
    expect(saveRelaunchMock.mock.invocationCallOrder[0]).toBeLessThan(installMock.mock.invocationCallOrder[0])
    expect(installMock).toHaveBeenCalled()
    expect(relaunchMock).toHaveBeenCalled()
    expect(result.current.updateStatus).toEqual({ status: "idle" })
  })

  it("notifies once when an update has downloaded, and never again for that version", async () => {
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.2.3", download: downloadMock, install: vi.fn() })

    const first = renderHook(() => useAppUpdate())
    await vi.waitFor(() => expect(toasts()).toHaveLength(1))
    expect(toasts()[0][1]).toMatchObject({ version: "1.2.3", title: expect.stringContaining("1.2.3") })
    expect(saveNotifiedMock).toHaveBeenCalledWith("1.2.3")
    first.unmount()

    // The next start downloads the same update again: the saved version keeps it quiet.
    loadNotifiedMock.mockResolvedValue("1.2.3")
    renderHook(() => useAppUpdate())
    await vi.waitFor(() => expect(loadNotifiedMock).toHaveBeenCalledTimes(2))
    await act(() => Promise.resolve())
    expect(toasts()).toHaveLength(1)
  })

  it("installs when Update now is clicked on the notification", async () => {
    const installMock = vi.fn().mockResolvedValue(undefined)
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.2.3", download: downloadMock, install: installMock })

    const { unmount } = renderHook(() => useAppUpdate())
    await vi.waitFor(() => expect(toasts()).toHaveLength(1))
    expect(installMock).not.toHaveBeenCalled()

    const [event, clicked] = listenMock.mock.calls[0]
    expect(event).toBe("update:install")
    await act(async () => clicked())
    await vi.waitFor(() => expect(installMock).toHaveBeenCalledTimes(1))
    unmount()
  })

  it("counts a denied notification permission as notified", async () => {
    grantedMock.mockResolvedValue(false)
    requestPermissionMock.mockResolvedValue("denied")
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.2.3", download: downloadMock, install: vi.fn() })

    renderHook(() => useAppUpdate())
    await vi.waitFor(() => expect(requestPermissionMock).toHaveBeenCalled())
    await act(() => Promise.resolve())
    expect(saveNotifiedMock).toHaveBeenCalledWith("1.2.3")
    expect(toasts()).toHaveLength(0)
    expect(invokeMock).not.toHaveBeenCalledWith("play_alert_sound", expect.anything())
  })

  // The toast itself is silent (seen 0.7.12 → 0.7.13: `<audio silent="true"/>`), so it went unnoticed.
  it("plays the sound picked for usage alerts with the update notification", async () => {
    loadAlertSettingsMock.mockResolvedValue({ levels: [80, 95], sound: "chime", customSoundName: null })
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.2.3", download: downloadMock, install: vi.fn() })

    renderHook(() => useAppUpdate())
    await vi.waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("play_alert_sound", { sound: "chime", preview: false })
    )
    expect(toasts()).toHaveLength(1)
  })

  it("installs even when the relaunch mark can't be saved", async () => {
    const installMock = vi.fn().mockResolvedValue(undefined)
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    saveRelaunchMock.mockRejectedValue(new Error("store failed"))
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: installMock })
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())

    await act(() => result.current.triggerInstall())
    expect(installMock).toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  it("opens the panel when started as the version an update installed", async () => {
    checkMock.mockReturnValue(new Promise(() => {}))
    loadRelaunchMock.mockResolvedValue("1.2.3")
    getVersionMock.mockResolvedValue("1.2.3")

    const { result } = renderHook(() => useAppUpdate())
    expect(result.current.afterUpdate).toBeNull()

    await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledWith("show_panel"))
    expect(saveRelaunchMock).toHaveBeenCalledWith(null)
    // What's new follows it (`use-whats-new.ts`).
    await vi.waitFor(() => expect(result.current.afterUpdate).toBe(true))
  })

  it("only clears the mark when started as another version (the install failed)", async () => {
    checkMock.mockReturnValue(new Promise(() => {}))
    loadRelaunchMock.mockResolvedValue("1.2.3")
    getVersionMock.mockResolvedValue("1.2.2")

    renderHook(() => useAppUpdate())

    await vi.waitFor(() => expect(getVersionMock).toHaveBeenCalled())
    await act(() => Promise.resolve())
    expect(saveRelaunchMock).toHaveBeenCalledWith(null)
    // The update check reads the proxy setting; only the panel must stay shut.
    expect(invokeMock).not.toHaveBeenCalledWith("show_panel")
  })

  it("opens nothing without a relaunch mark", async () => {
    checkMock.mockReturnValue(new Promise(() => {}))

    const { result } = renderHook(() => useAppUpdate())

    await vi.waitFor(() => expect(loadRelaunchMock).toHaveBeenCalled())
    await act(() => Promise.resolve())
    expect(result.current.afterUpdate).toBe(false)
    expect(saveRelaunchMock).not.toHaveBeenCalled()
    // The update check reads the proxy setting; only the panel must stay shut.
    expect(invokeMock).not.toHaveBeenCalledWith("show_panel")
  })

  it("transitions to error on install failure", async () => {
    const installMock = vi.fn().mockRejectedValue(new Error("install failed"))
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: installMock })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve()) // wait for download

    await act(() => result.current.triggerInstall())
    expect(result.current.updateStatus).toEqual({ status: "error", message: "Install failed" })
  })

  it("does not update state after unmount during check", async () => {
    const resolveRef: { current: ((val: any) => void) | null } = { current: null }
    checkMock.mockReturnValue(new Promise((resolve) => { resolveRef.current = resolve }))

    const { result, unmount } = renderHook(() => useAppUpdate())
    const statusAtUnmount = result.current.updateStatus
    unmount()
    resolveRef.current?.({ version: "1.0.0", download: vi.fn(), install: vi.fn() })
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual(statusAtUnmount)
  })

  it("does not update state after unmount when check rejects", async () => {
    const rejectRef: { current: ((error: unknown) => void) | null } = { current: null }
    checkMock.mockReturnValue(new Promise((_, reject) => { rejectRef.current = reject }))

    const { result, unmount } = renderHook(() => useAppUpdate())
    const statusAtUnmount = result.current.updateStatus
    unmount()
    rejectRef.current?.(new Error("network error"))
    await act(() => Promise.resolve())
    expect(result.current.updateStatus).toEqual(statusAtUnmount)
  })

  it("ignores download events after unmount", async () => {
    let emitEvent: ((event: any) => void) | null = null
    let resolveDownload: (() => void) | null = null
    const downloadMock = vi.fn((onEvent: (event: any) => void) => {
      emitEvent = onEvent
      return new Promise<void>((resolve) => { resolveDownload = resolve })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: vi.fn() })

    const { result, unmount } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    const statusAtUnmount = result.current.updateStatus
    unmount()

    emitEvent?.({ event: "Started", data: { contentLength: 100 } })
    emitEvent?.({ event: "Progress", data: { chunkLength: 50 } })
    emitEvent?.({ event: "Finished", data: {} })
    await act(async () => { resolveDownload?.() })

    expect(result.current.updateStatus).toEqual(statusAtUnmount)
  })

  it("does not trigger install when not in ready state", async () => {
    vi.useFakeTimers()
    checkMock.mockResolvedValue(null)
    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())

    await act(() => result.current.triggerInstall())
    // Install ignored (we're not ready)
    expect(result.current.updateStatus).toEqual({ status: "up-to-date" })
    vi.useRealTimers()
  })

  it("does not trigger install while downloading", async () => {
    let resolveDownload: (() => void) | null = null
    const installMock = vi.fn().mockResolvedValue(undefined)
    const downloadMock = vi.fn((onEvent: (event: any) => void) => {
      onEvent({ event: "Started", data: { contentLength: 100 } })
      return new Promise<void>((resolve) => { resolveDownload = resolve })
    })
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: installMock })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve())
    expect(result.current.updateStatus.status).toBe("downloading")

    await act(() => result.current.triggerInstall())
    expect(installMock).not.toHaveBeenCalled()

    // Cleanup: resolve download
    await act(async () => { resolveDownload?.() })
  })

  it("prevents concurrent install attempts", async () => {
    let resolveInstall: (() => void) | null = null
    const installMock = vi.fn(() => new Promise<void>((resolve) => { resolveInstall = resolve }))
    const downloadMock = vi.fn(async (onEvent: (event: any) => void) => {
      onEvent({ event: "Finished", data: {} })
    })
    relaunchMock.mockResolvedValue(undefined)
    checkMock.mockResolvedValue({ version: "1.0.0", download: downloadMock, install: installMock })

    const { result } = renderHook(() => useAppUpdate())
    await act(() => Promise.resolve())
    await act(() => Promise.resolve()) // wait for download

    act(() => { void result.current.triggerInstall() })
    act(() => { void result.current.triggerInstall() })
    await act(() => Promise.resolve())

    expect(result.current.updateStatus).toEqual({ status: "installing" })
    expect(installMock).toHaveBeenCalledTimes(1)

    await act(async () => { resolveInstall?.() })
  })
})
