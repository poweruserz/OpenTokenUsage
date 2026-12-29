import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_AUTO_UPDATE_INTERVAL,
  DEFAULT_DISPLAY_MODE,
  DEFAULT_GLOBAL_SHORTCUT,
  DEFAULT_MENUBAR_ICON_STYLE,
  DEFAULT_PLUGIN_SETTINGS,
  DEFAULT_RESET_TIMER_DISPLAY_MODE,
  DEFAULT_START_ON_LOGIN,
  DEFAULT_THEME_MODE,
  DEFAULT_TIME_FORMAT_MODE,
  alertLevelsFor,
  arePluginSettingsEqual,
  normalizeAlertSettings,
  normalizeCardFeatures,
  DEFAULT_CARD_FEATURES,
  refillAlertPoints,
  normalizePanelWidth,
  getEnabledPluginIds,
  loadAutoUpdateInterval,
  loadCollapsedSections,
  saveCollapsedSections,
  loadDisplayMode,
  loadGlobalShortcut,
  loadMenubarIconStyle,
  loadPluginSettings,
  loadResetTimerDisplayMode,
  loadStartOnLogin,
  loadTimeFormatMode,
  loadTaskbarStripStyle,
  loadTaskbarStrip,
  loadRememberPanelPosition,
  migrateLegacyTraySettings,
  migrateWindsurfToDevin,
  loadThemeMode,
  normalizePluginSettings,
  saveAutoUpdateInterval,
  saveDisplayMode,
  saveGlobalShortcut,
  saveMenubarIconStyle,
  savePluginSettings,
  saveResetTimerDisplayMode,
  saveStartOnLogin,
  saveThemeMode,
  saveTimeFormatMode,
  saveTaskbarStripStyle,
} from "@/lib/settings"
import type { PluginMeta } from "@/lib/plugin-types"

const storeState = new Map<string, unknown>()
const storeDeleteMock = vi.fn()
const storeSaveMock = vi.fn()

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get<T>(key: string): Promise<T | null> {
      if (!storeState.has(key)) return undefined as T | null
      return storeState.get(key) as T | null
    }
    async set<T>(key: string, value: T): Promise<void> {
      storeState.set(key, value)
    }
    async delete(key: string): Promise<void> {
      storeDeleteMock(key)
      storeState.delete(key)
    }
    async save(): Promise<void> {
      storeSaveMock()
    }
  },
}))

describe("settings", () => {
  beforeEach(() => {
    storeState.clear()
    storeDeleteMock.mockReset()
    storeSaveMock.mockReset()
  })

  it("loads defaults when no settings stored", async () => {
    await expect(loadPluginSettings()).resolves.toEqual(DEFAULT_PLUGIN_SETTINGS)
  })

  it("starts a detail section added since the list was saved closed, until the user opens it", async () => {
    // Saved before the year existed: it starts closed like the defaults, the rest as chosen.
    storeState.set("collapsedSections", ["heatmap"])
    await expect(loadCollapsedSections()).resolves.toEqual(["heatmap", "year"])
    // Opened once and saved: it stays open.
    await saveCollapsedSections(["heatmap"])
    await expect(loadCollapsedSections()).resolves.toEqual(["heatmap"])
  })

  it("keeps an opened year section open through a backup", async () => {
    const { buildSettingsBackup, restoreSettingsBackup } = await import("@/lib/settings-backup")
    await saveCollapsedSections(["heatmap"])
    const backup = await buildSettingsBackup()
    storeState.clear()
    await restoreSettingsBackup(backup)
    await expect(loadCollapsedSections()).resolves.toEqual(["heatmap"])
  })

  it("shows the taskbar strip unless it was turned off or a tray style with numbers was picked", async () => {
    storeState.clear()
    await expect(loadTaskbarStrip()).resolves.toBe(true)
    storeState.set("menubarIconStyle", "numbers")
    await expect(loadTaskbarStrip()).resolves.toBe(false)
    storeState.set("menubarIconStyle", "icon")
    storeState.set("taskbarStrip", false)
    await expect(loadTaskbarStrip()).resolves.toBe(false)
    // A tray style from before `menubarIconStyle`, migrated only later in the bootstrap.
    storeState.clear()
    storeState.set("trayIconStyle", "bars")
    await expect(loadTaskbarStrip()).resolves.toBe(false)
    // One that migrates to the plain icon gets the strip on its first start already.
    storeState.clear()
    storeState.set("trayIconStyle", "provider")
    await expect(loadTaskbarStrip()).resolves.toBe(true)
  })

  it("remembers the panel's spot on a new install, not on an older one, and keeps a choice", async () => {
    storeState.clear()
    await expect(loadRememberPanelPosition()).resolves.toBe(true)
    expect(storeState.get("rememberPanelPosition")).toBe(true)
    storeState.clear()
    storeState.set("plugins", { order: ["claude"], disabled: [] })
    await expect(loadRememberPanelPosition()).resolves.toBe(false)
    expect(storeState.get("rememberPanelPosition")).toBe(false)
    storeState.set("rememberPanelPosition", true)
    await expect(loadRememberPanelPosition()).resolves.toBe(true)
  })

  it("saves strip placement and restores it after reloading settings", async () => {
    const original = await loadTaskbarStripStyle()
    await saveTaskbarStripStyle({ ...original, position: "left", offset: 120 })
    expect(storeSaveMock).toHaveBeenCalled()
    await expect(loadTaskbarStripStyle()).resolves.toEqual({ ...original, position: "left", offset: 120 })
  })

  it("starts usage colors off on a new install and keeps them on for an install from before", async () => {
    await expect(loadTaskbarStripStyle()).resolves.toMatchObject({ colorMode: "off" })
    // Saved: the plugin settings a new install's first start saves don't make it look like an update.
    storeState.set("plugins", { order: ["claude"], disabled: [] })
    await expect(loadTaskbarStripStyle()).resolves.toMatchObject({ colorMode: "off" })

    storeState.clear()
    storeState.set("plugins", { order: ["claude"], disabled: [] })
    await expect(loadTaskbarStripStyle()).resolves.toMatchObject({ colorMode: "heat" })
    // A style the user saved is taken as it is.
    storeState.set("taskbarStripStyle", { colorMode: "traffic" })
    await expect(loadTaskbarStripStyle()).resolves.toMatchObject({ colorMode: "traffic" })
    // One saved before color modes existed kept its colors on.
    storeState.set("taskbarStripStyle", { usageColors: true, fontSize: 13 })
    await expect(loadTaskbarStripStyle()).resolves.toMatchObject({ colorMode: "heat" })
  })

  it("sanitizes stored settings", async () => {
    storeState.set("plugins", { order: ["a"], disabled: "nope" })
    await expect(loadPluginSettings()).resolves.toEqual({
      order: ["a"],
      disabled: [],
    })
  })

  it("saves settings", async () => {
    const settings = { order: ["a"], disabled: ["b"] }
    await savePluginSettings(settings)
    await expect(loadPluginSettings()).resolves.toEqual(settings)
  })

  it("normalizes order + disabled against known plugins", () => {
    const plugins: PluginMeta[] = [
      { id: "a", name: "A", iconUrl: "", lines: [] },
      { id: "b", name: "B", iconUrl: "", lines: [] },
    ]
    const normalized = normalizePluginSettings(
      { order: ["b", "b", "c"], disabled: ["c", "a"] },
      plugins
    )
    expect(normalized).toEqual({ order: ["b", "a"], disabled: ["a"] })
  })

  it("starts a new install with every provider off, Claude and Codex too", () => {
    const plugins: PluginMeta[] = [
      { id: "codex", name: "Codex", iconUrl: "", lines: [], primaryCandidates: [] },
      { id: "claude", name: "Claude", iconUrl: "", lines: [], primaryCandidates: [] },
      { id: "devin", name: "Devin", iconUrl: "", lines: [], primaryCandidates: [] },
    ]
    const result = normalizePluginSettings({ order: [], disabled: [] }, plugins)
    expect(result.order).toEqual(["claude", "codex", "devin"])
    expect(result.disabled).toEqual(["claude", "codex", "devin"])
  })

  it("turns off only the providers an update adds", () => {
    const plugins: PluginMeta[] = [
      { id: "claude", name: "Claude", iconUrl: "", lines: [], primaryCandidates: [] },
      { id: "codex", name: "Codex", iconUrl: "", lines: [], primaryCandidates: [] },
    ]
    const result = normalizePluginSettings({ order: ["claude"], disabled: [] }, plugins)
    expect(result).toEqual({ order: ["claude", "codex"], disabled: ["codex"] })
  })

  it("migrates enabled windsurf settings to enabled devin settings", () => {
    const result = migrateWindsurfToDevin({
      order: ["claude", "windsurf", "codex"],
      disabled: [],
    })

    expect(result).toEqual({
      order: ["claude", "devin", "codex"],
      disabled: [],
    })
  })

  it("keeps devin enabled when enabled windsurf conflicts with a stale disabled devin entry", () => {
    const result = migrateWindsurfToDevin({
      order: ["claude", "windsurf", "codex"],
      disabled: ["devin"],
    })

    expect(result).toEqual({
      order: ["claude", "devin", "codex"],
      disabled: [],
    })
  })

  it("migrates disabled windsurf settings to disabled devin settings", () => {
    const result = migrateWindsurfToDevin({
      order: ["windsurf", "claude"],
      disabled: ["windsurf"],
    })

    expect(result).toEqual({
      order: ["devin", "claude"],
      disabled: ["devin"],
    })
  })

  it("does not disable an existing devin entry when removing old windsurf settings", () => {
    const result = migrateWindsurfToDevin({
      order: ["windsurf", "devin", "claude"],
      disabled: ["windsurf"],
    })

    expect(result).toEqual({
      order: ["devin", "claude"],
      disabled: [],
    })
  })

  it("compares settings equality", () => {
    const a = { order: ["a"], disabled: [] }
    const b = { order: ["a"], disabled: [] }
    const c = { order: ["b"], disabled: [] }
    expect(arePluginSettingsEqual(a, b)).toBe(true)
    expect(arePluginSettingsEqual(a, c)).toBe(false)
  })

  it("returns enabled plugin ids", () => {
    expect(getEnabledPluginIds({ order: ["a", "b"], disabled: ["b"] })).toEqual(["a"])
  })

  it("loads default auto-update interval when missing", async () => {
    await expect(loadAutoUpdateInterval()).resolves.toBe(DEFAULT_AUTO_UPDATE_INTERVAL)
  })

  it("loads stored auto-update interval", async () => {
    storeState.set("autoUpdateInterval", 30)
    await expect(loadAutoUpdateInterval()).resolves.toBe(30)
  })

  it("saves auto-update interval", async () => {
    await saveAutoUpdateInterval(5)
    await expect(loadAutoUpdateInterval()).resolves.toBe(5)
  })

  it("persists Smart refresh without changing fixed interval support", async () => {
    await saveAutoUpdateInterval("smart")
    await expect(loadAutoUpdateInterval()).resolves.toBe("smart")
    storeState.set("autoUpdateInterval", "broken")
    await expect(loadAutoUpdateInterval()).resolves.toBe(DEFAULT_AUTO_UPDATE_INTERVAL)
  })

  describe("theme mode", () => {
    beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 11) }))
    afterEach(() => void vi.useRealTimers())

    it("loads default theme mode when missing", async () => {
      await expect(loadThemeMode()).resolves.toBe(DEFAULT_THEME_MODE)
    })

    it("loads stored theme mode", async () => {
      storeState.set("themeMode", "dark")
      await expect(loadThemeMode()).resolves.toBe("dark")
    })

    it("saves theme mode", async () => {
      await saveThemeMode("light")
      await expect(loadThemeMode()).resolves.toBe("light")
    })

    it("moves the old system and OLED themes to dark", async () => {
      storeState.set("themeMode", "system")
      await expect(loadThemeMode()).resolves.toBe("dark")
      storeState.set("themeMode", "oled")
      await expect(loadThemeMode()).resolves.toBe("dark")
    })

    it("falls back to default for invalid theme mode", async () => {
      storeState.set("themeMode", "invalid")
      await expect(loadThemeMode()).resolves.toBe(DEFAULT_THEME_MODE)
    })

    it("shows Christmas through 10 January, then the user's own theme again", async () => {
      storeState.set("themeMode", "light")
      vi.setSystemTime(new Date(2027, 0, 10, 23, 59))
      await expect(loadThemeMode()).resolves.toBe("christmas")
      vi.setSystemTime(new Date(2027, 0, 11))
      await expect(loadThemeMode()).resolves.toBe("light")
    })

    it("keeps another theme picked during the season, and Christmas picked again ends with it", async () => {
      vi.setSystemTime(new Date(2027, 0, 1))
      await saveThemeMode("light")
      await expect(loadThemeMode()).resolves.toBe("light")
      await saveThemeMode("christmas")
      await expect(loadThemeMode()).resolves.toBe("christmas")
      vi.setSystemTime(new Date(2027, 0, 11))
      await expect(loadThemeMode()).resolves.toBe("light")
      await saveThemeMode("christmas")
      await expect(loadThemeMode()).resolves.toBe("christmas")
    })
  })

  it("loads default display mode when missing", async () => {
    await expect(loadDisplayMode()).resolves.toBe(DEFAULT_DISPLAY_MODE)
  })

  it("loads stored display mode", async () => {
    storeState.set("displayMode", "left")
    await expect(loadDisplayMode()).resolves.toBe("left")
  })

  it("saves display mode", async () => {
    await saveDisplayMode("left")
    await expect(loadDisplayMode()).resolves.toBe("left")
  })

  it("falls back to default for invalid display mode", async () => {
    storeState.set("displayMode", "invalid")
    await expect(loadDisplayMode()).resolves.toBe(DEFAULT_DISPLAY_MODE)
  })

  it("loads default reset timer display mode when missing", async () => {
    await expect(loadResetTimerDisplayMode()).resolves.toBe(DEFAULT_RESET_TIMER_DISPLAY_MODE)
  })

  it("loads stored reset timer display mode", async () => {
    storeState.set("resetTimerDisplayMode", "absolute")
    await expect(loadResetTimerDisplayMode()).resolves.toBe("absolute")
  })

  it("saves reset timer display mode", async () => {
    await saveResetTimerDisplayMode("relative")
    await expect(loadResetTimerDisplayMode()).resolves.toBe("relative")
  })

  it("falls back to default for invalid reset timer display mode", async () => {
    storeState.set("resetTimerDisplayMode", "invalid")
    await expect(loadResetTimerDisplayMode()).resolves.toBe(DEFAULT_RESET_TIMER_DISPLAY_MODE)
  })

  it("loads default time format mode when missing", async () => {
    await expect(loadTimeFormatMode()).resolves.toBe(DEFAULT_TIME_FORMAT_MODE)
  })

  it("loads stored time format mode", async () => {
    storeState.set("timeFormatMode", "24h")
    await expect(loadTimeFormatMode()).resolves.toBe("24h")
  })

  it("saves time format mode", async () => {
    await saveTimeFormatMode("12h")
    await expect(loadTimeFormatMode()).resolves.toBe("12h")
  })

  it("falls back to default for invalid time format mode", async () => {
    storeState.set("timeFormatMode", "invalid")
    await expect(loadTimeFormatMode()).resolves.toBe(DEFAULT_TIME_FORMAT_MODE)
  })

  it("migrates and removes legacy tray settings keys", async () => {
    storeState.set("trayIconStyle", "provider")
    storeState.set("trayShowPercentage", false)

    await migrateLegacyTraySettings()

    expect(storeState.has("trayIconStyle")).toBe(false)
    expect(storeState.has("trayShowPercentage")).toBe(false)
  })

  it("migrates legacy trayIconStyle=bars to menubarIconStyle=bars when new key not set", async () => {
    storeState.set("trayIconStyle", "bars")

    await migrateLegacyTraySettings()

    expect(storeState.get("menubarIconStyle")).toBe("bars")
    expect(storeState.has("trayIconStyle")).toBe(false)
  })

  it("does not overwrite menubarIconStyle when already set during legacy migration", async () => {
    storeState.set("trayIconStyle", "bars")
    storeState.set("menubarIconStyle", "icon")

    await migrateLegacyTraySettings()

    expect(storeState.get("menubarIconStyle")).toBe("icon")
    expect(storeState.has("trayIconStyle")).toBe(false)
  })

  it("migrates legacy trayIconStyle=circle to menubarIconStyle=percent when new key not set", async () => {
    storeState.set("trayIconStyle", "circle")

    await migrateLegacyTraySettings()

    expect(storeState.get("menubarIconStyle")).toBe("percent")
    expect(storeState.has("trayIconStyle")).toBe(false)
  })

  it("does not set menubarIconStyle when legacy trayIconStyle is non-bars", async () => {
    storeState.set("trayIconStyle", "provider")

    await migrateLegacyTraySettings()

    expect(storeState.has("menubarIconStyle")).toBe(false)
    expect(storeState.has("trayIconStyle")).toBe(false)
  })

  it("loads default menubar icon style when missing", async () => {
    await expect(loadMenubarIconStyle()).resolves.toBe(DEFAULT_MENUBAR_ICON_STYLE)
  })

  it("loads stored menubar icon style", async () => {
    storeState.set("menubarIconStyle", "bars")
    await expect(loadMenubarIconStyle()).resolves.toBe("bars")
  })

  it("saves menubar icon style", async () => {
    await saveMenubarIconStyle("bars")
    await expect(loadMenubarIconStyle()).resolves.toBe("bars")
  })

  it("loads stored menubar percent icon style", async () => {
    storeState.set("menubarIconStyle", "percent")
    await expect(loadMenubarIconStyle()).resolves.toBe("percent")
  })

  it("saves menubar percent icon style", async () => {
    await saveMenubarIconStyle("percent")
    await expect(loadMenubarIconStyle()).resolves.toBe("percent")
  })

  it("falls back to default for invalid menubar icon style", async () => {
    storeState.set("menubarIconStyle", "invalid")
    await expect(loadMenubarIconStyle()).resolves.toBe(DEFAULT_MENUBAR_ICON_STYLE)
  })

  // The duplicate Default/Weekly menubarMetric was folded into trayMetric.
  it("migrates legacy weekly menubar metric into tray metric", async () => {
    storeState.set("menubarMetric", "weekly")
    await migrateLegacyTraySettings()
    expect(storeState.get("trayMetric")).toBe("Weekly")
    expect(storeState.has("menubarMetric")).toBe(false)
  })

  it("keeps an explicit tray metric over the legacy menubar metric", async () => {
    storeState.set("menubarMetric", "weekly")
    storeState.set("trayMetric", "Session")
    await migrateLegacyTraySettings()
    expect(storeState.get("trayMetric")).toBe("Session")
    expect(storeState.has("menubarMetric")).toBe(false)
  })

  it("drops a legacy default menubar metric without touching tray metric", async () => {
    storeState.set("menubarMetric", "default")
    await migrateLegacyTraySettings()
    expect(storeState.has("trayMetric")).toBe(false)
    expect(storeState.has("menubarMetric")).toBe(false)
  })

  it("skips legacy tray migration when keys are absent", async () => {
    await expect(migrateLegacyTraySettings()).resolves.toBeUndefined()
    expect(storeState.has("trayIconStyle")).toBe(false)
    expect(storeState.has("trayShowPercentage")).toBe(false)
    expect(storeDeleteMock).not.toHaveBeenCalled()
    expect(storeSaveMock).not.toHaveBeenCalled()
  })

  it("migrates when only one legacy tray key is present", async () => {
    storeState.set("trayShowPercentage", true)

    await migrateLegacyTraySettings()

    expect(storeState.has("trayShowPercentage")).toBe(false)
    expect(storeDeleteMock).toHaveBeenCalledWith("trayShowPercentage")
    expect(storeSaveMock).toHaveBeenCalledTimes(1)
  })

  it("falls back to nulling legacy keys if delete is unavailable", async () => {
    const { LazyStore } = await import("@tauri-apps/plugin-store")
    const prototype = LazyStore.prototype as { delete?: (key: string) => Promise<void> }
    const originalDelete = prototype.delete

    // Simulate older store implementation with no delete() method.
    prototype.delete = undefined
    storeState.set("trayIconStyle", "provider")

    try {
      await migrateLegacyTraySettings()
    } finally {
      prototype.delete = originalDelete
    }

    expect(storeDeleteMock).not.toHaveBeenCalled()
    expect(storeState.get("trayIconStyle")).toBeNull()
    expect(storeSaveMock).toHaveBeenCalledTimes(1)
  })

  it("loads default global shortcut when missing", async () => {
    await expect(loadGlobalShortcut()).resolves.toBe(DEFAULT_GLOBAL_SHORTCUT)
  })

  it("loads stored global shortcut values", async () => {
    storeState.set("globalShortcut", "CommandOrControl+Shift+O")
    await expect(loadGlobalShortcut()).resolves.toBe("CommandOrControl+Shift+O")

    storeState.set("globalShortcut", null)
    await expect(loadGlobalShortcut()).resolves.toBe(null)
  })

  it("falls back to default for invalid global shortcut values", async () => {
    storeState.set("globalShortcut", 1234)
    await expect(loadGlobalShortcut()).resolves.toBe(DEFAULT_GLOBAL_SHORTCUT)
  })

  it("saves global shortcut values", async () => {
    await saveGlobalShortcut("CommandOrControl+Shift+O")
    await expect(loadGlobalShortcut()).resolves.toBe("CommandOrControl+Shift+O")
  })

  it("loads default start on login when missing", async () => {
    await expect(loadStartOnLogin()).resolves.toBe(DEFAULT_START_ON_LOGIN)
  })

  it("loads stored start on login value", async () => {
    storeState.set("startOnLogin", true)
    await expect(loadStartOnLogin()).resolves.toBe(true)
  })

  it("saves start on login value", async () => {
    await saveStartOnLogin(true)
    await expect(loadStartOnLogin()).resolves.toBe(true)
  })

  it("falls back to default for invalid start on login value", async () => {
    storeState.set("startOnLogin", "invalid")
    await expect(loadStartOnLogin()).resolves.toBe(DEFAULT_START_ON_LOGIN)
  })
})

// Each case imports the module afresh: the state is created once per app start and kept in memory.
describe("alert settings", () => {
  it("keeps each provider's own known levels and drops the rest", () => {
    const settings = normalizeAlertSettings({
      levels: [80, 95],
      providerLevels: { claude: [70, 33, 90], cursor: [], "Bad Id": [80], codex: "80" },
      sound: "chime",
    })
    expect(settings.providerLevels).toEqual({ claude: [70, 90], cursor: [] })
    expect(alertLevelsFor(settings, "claude")).toEqual([70, 90])
    expect(alertLevelsFor(settings, "cursor")).toEqual([])
    expect(alertLevelsFor(settings, "codex")).toEqual([80, 95])
    expect(normalizeAlertSettings(undefined).providerLevels).toEqual({})
  })

  it("keeps the panel width within its bounds, whole pixels", () => {
    expect(normalizePanelWidth(undefined)).toBe(400)
    expect(normalizePanelWidth("480")).toBe(400)
    expect(normalizePanelWidth(Number.NaN)).toBe(400)
    expect(normalizePanelWidth(300)).toBe(400)
    expect(normalizePanelWidth(480.6)).toBe(481)
    expect(normalizePanelWidth(9000)).toBe(560)
  })

  it("keeps usage spike notifications on unless they were turned off", () => {
    expect(normalizeAlertSettings(undefined).spikes).toBe(true)
    expect(normalizeAlertSettings({ levels: [80] }).spikes).toBe(true) // settings saved before spikes existed
    expect(normalizeAlertSettings({ spikes: false }).spikes).toBe(false)
  })

  it("keeps early refill notifications on at 10 points unless changed", () => {
    expect(refillAlertPoints(normalizeAlertSettings(undefined))).toBe(10)
    expect(refillAlertPoints(normalizeAlertSettings({ refillPoints: 20 }))).toBe(20)
    expect(refillAlertPoints(normalizeAlertSettings({ refillPoints: 7 }))).toBe(10) // not an offered step
    expect(refillAlertPoints(normalizeAlertSettings({ refills: false, refillPoints: 20 }))).toBeNull()
  })

  it("shows live sessions and every tool's spend unless turned off", () => {
    expect(normalizeCardFeatures(undefined)).toEqual(DEFAULT_CARD_FEATURES)
    expect(
      normalizeCardFeatures({ liveSessions: false, spend: false, spendToolsOff: ["grok", "nope", 3], tokscale: "yes", autoExport: true })
    ).toEqual({
      ...DEFAULT_CARD_FEATURES,
      liveSessions: false,
      spend: false,
      spendToolsOff: ["grok"],
      autoExport: true,
    })
    expect(normalizeCardFeatures({ sessionsOnOverview: false }).sessionsOnOverview).toBe(false)
    // tokscale runs a downloaded package: only an explicit true turns it on.
    expect(DEFAULT_CARD_FEATURES.tokscale).toBe(false)
    expect(normalizeCardFeatures({ tokscale: true }).tokscale).toBe(true)
  })
})

describe("star prompt", () => {
  const PLUGINS = { order: ["claude"], disabled: [] }

  beforeEach(() => {
    storeState.clear()
    vi.resetModules()
  })

  it("is due at once for an existing install and 3 hours later for a new one", async () => {
    storeState.set("plugins", PLUGINS)
    const existing = await import("@/lib/settings")
    await expect(existing.initStarPrompt(1000)).resolves.toEqual({ showAfter: 1000, shown: false })

    storeState.clear()
    vi.resetModules()
    const fresh = await import("@/lib/settings")
    const due = 1000 + fresh.STAR_PROMPT_DELAY_MS
    await expect(fresh.initStarPrompt(1000)).resolves.toEqual({ showAfter: due, shown: false })

    // The new install's first plugin-settings save comes after: the next start keeps its 3 hours.
    storeState.set("plugins", PLUGINS)
    vi.resetModules()
    const restarted = await import("@/lib/settings")
    await expect(restarted.initStarPrompt(5000)).resolves.toEqual({ showAfter: due, shown: false })
  })

  it("stays shown once shown, now and after a restart", async () => {
    const settings = await import("@/lib/settings")
    await settings.initStarPrompt(1000)
    await settings.markStarPromptShown()
    await expect(settings.initStarPrompt()).resolves.toMatchObject({ shown: true })

    vi.resetModules()
    const next = await import("@/lib/settings")
    await expect(next.initStarPrompt()).resolves.toMatchObject({ shown: true })
  })

  it("starts over from a malformed saved value", async () => {
    storeState.set("starPrompt", { showAfter: "soon", shown: 1 })
    storeState.set("plugins", PLUGINS)
    const settings = await import("@/lib/settings")
    await expect(settings.initStarPrompt(7)).resolves.toEqual({ showAfter: 7, shown: false })
  })
})
