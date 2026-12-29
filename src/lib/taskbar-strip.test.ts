import { describe, expect, it } from "vitest"
import type { PluginMeta, PluginOutput } from "@/lib/plugin-types"
import {
  DEFAULT_TASKBAR_STRIP_STYLE,
  normalizeTaskbarStripStyle,
  stripMonitorsArg,
  TASKBAR_STRIP_COLOR_SCALES,
  type TaskbarStripStyle,
} from "@/lib/settings"
import {
  buildTaskbarStripItems,
  colorOnScale,
  followedCard,
  makeTaskbarStripSvg,
  readableOnTaskbar,
  stripPluginSettings,
  stripTextLabel,
  stripToolRunning,
} from "@/lib/taskbar-strip"
import { readableBrandColor } from "@/lib/tray-provider-icons"
import { PACE_COLORS } from "@/lib/tray-primary-progress"
import { normalizeStripDpis } from "@/hooks/app/use-taskbar-strip"

const meta = (id: string, brandColor?: string, patch: Partial<PluginMeta> = {}) =>
  ({
    id,
    name: id,
    iconUrl: `data:image/svg+xml;base64,${id}`,
    brandColor,
    lines: [],
    primaryCandidates: ["Session"],
    ...patch,
  }) as PluginMeta

const pluginsMeta = [meta("claude", "#DE7356"), meta("codex", "#000000")]
const style = (patch: Partial<TaskbarStripStyle> = {}) => ({ ...DEFAULT_TASKBAR_STRIP_STYLE, ...patch })

const build = (patch: Partial<TaskbarStripStyle> = {}, displayMode: "used" | "left" = "used", onLightTaskbar = false) =>
  buildTaskbarStripItems({
    order: ["claude", "codex"],
    pluginStates: {},
    primaryBars: [
      { id: "claude", fraction: 0.58, label: "Session" },
      { id: "codex", fraction: 0.95, label: "Weekly" },
    ],
    weeklyBars: [
      { id: "claude", fraction: 0.12, label: "Weekly", weekly: true },
      { id: "codex", fraction: 0.95, label: "Weekly", weekly: true },
    ],
    pluginsMeta,
    onLightTaskbar,
    logoColors: true,
    displayMode,
    style: style(patch),
  })

describe("buildTaskbarStripItems", () => {
  it("puts the primary value on top and a separate weekly line below", () => {
    const [claude, codex] = build({ colorMode: "off" })
    expect(claude!.lines).toEqual([
      { text: "58%", color: "#ffffff", used: 0.58, fill: 0.58, label: "Session" },
      { text: "12%", color: "#ffffff", used: 0.12, fill: 0.12, label: "Weekly" },
    ])
    expect(claude!.logoColor).toBe("#DE7356")
    // Weekly is already the primary line: no duplicate; a black brand falls back to white.
    expect(codex!.lines).toHaveLength(1)
    expect(codex!.logoColor).toBe("white")
  })

  it("colors numbers by the share used and follows the chosen text color", () => {
    const [claude, codex] = build({ colorMode: "thresholds", warnAt: 50, criticalAt: 90, textColor: "#00ff00" })
    expect(claude!.lines.map((line) => line.color)).toEqual([DEFAULT_TASKBAR_STRIP_STYLE.warnColor, "#00ff00"])
    expect(codex!.lines[0]!.color).toBe(DEFAULT_TASKBAR_STRIP_STYLE.criticalColor)
  })

  it("reads 'left' mode as the unused share", () => {
    // 0.95 left = 5% used: no warning color.
    const [, codex] = build({ colorMode: "thresholds" }, "left")
    expect(codex!.lines[0]!.color).toBe("#ffffff")
    // The bar fills as far as the number says.
    expect(codex!.lines[0]!.fill).toBe(0.95)
    expect(codex!.lines[0]!.used).toBeCloseTo(0.05)
  })

  it("colors a line by its pace, in the card's pace colors; no pace keeps the text color", () => {
    const [claude] = buildTaskbarStripItems({
      order: ["claude"],
      pluginStates: {},
      primaryBars: [{ id: "claude", fraction: 0.58, label: "Session", pace: "behind" }],
      weeklyBars: [{ id: "claude", fraction: 0.12, label: "Weekly", weekly: true }],
      pluginsMeta,
      onLightTaskbar: false,
      logoColors: true,
      displayMode: "used",
      style: style({ colorMode: "pace" }),
    })
    expect(claude!.lines.map((line) => line.color)).toEqual([PACE_COLORS.dark.behind, "#ffffff"])
  })

  it("shows today's remaining weekly points even in used mode and on a weekly-only plan", () => {
    const nowMs = Date.UTC(2026, 0, 2)
    const resetsAt = new Date(nowMs + 6 * 86_400_000).toISOString()
    const data: PluginOutput = {
      providerId: "codex", displayName: "Codex", iconUrl: "",
      lines: [{ type: "progress", label: "Weekly", used: 20, limit: 100, format: { kind: "percent" }, resetsAt }],
    }
    const weekly = { id: "codex", label: "Weekly", weekly: true, fraction: 0.2 }
    const [item] = buildTaskbarStripItems({
      order: ["codex"], pluginsMeta, pluginStates: { codex: { data } },
      primaryBars: [weekly], weeklyBars: [weekly], nowMs,
      onLightTaskbar: false, logoColors: true, displayMode: "used",
      style: style({ lineModes: { codex: "daily" } }),
    })
    expect(item.lines).toMatchObject([{ label: "Today", text: "9%" }])
    expect(item.lines[0].fill).toBeUndefined()
    expect(item.lines[0].used).toBeCloseTo(0.4)
    const args = { items: [item], style: style({ lineModes: { codex: "daily" } }), scale: 1 }
    expect(makeTaskbarStripSvg(args).svg).not.toContain('fill-opacity="0.25"')
    expect(makeTaskbarStripSvg({ ...args, bars: true }).svg).not.toContain('fill-opacity="0.25"')
    expect(build({ lineModes: { claude: "daily" } })[0].lines[0].text).toBe("--")
  })

  it("shows a day without a share as 0% in the text color, not as used up", () => {
    const resetsAt = new Date(2026, 0, 12).toISOString() // Monday
    const data: PluginOutput = {
      providerId: "codex", displayName: "Codex", iconUrl: "",
      lines: [{ type: "progress", label: "Weekly", used: 60, limit: 100, format: { kind: "percent" }, resetsAt }],
    }
    const weekly = { id: "codex", label: "Weekly", weekly: true, fraction: 0.6 }
    const today = (nowMs: number) =>
      buildTaskbarStripItems({
        order: ["codex"], pluginsMeta, pluginStates: { codex: { data } },
        primaryBars: [weekly], weeklyBars: [weekly], nowMs,
        onLightTaskbar: false, logoColors: true, displayMode: "used",
        style: style({ lineModes: { codex: "daily" }, dailyShares: [20, 20, 20, 20, 20, 0, 0], colorMode: "thresholds" }),
      })[0]!.lines[0]!
    expect(today(new Date(2026, 0, 9, 23).getTime())).toMatchObject({ text: "40%", used: 0 }) // Friday
    const saturday = today(new Date(2026, 0, 10, 10).getTime())
    expect(saturday).toMatchObject({ text: "0%", color: "#ffffff" })
    expect(saturday.used).toBeUndefined()
  })

  it("keeps the first line above Today whatever its name, and shows a provider without a weekly line as usual", () => {
    const lines = (weeklyBars: Parameters<typeof buildTaskbarStripItems>[0]["weeklyBars"], label: string) =>
      buildTaskbarStripItems({
        order: ["codex"], pluginsMeta, pluginStates: {},
        primaryBars: [{ id: "codex", fraction: 0.3, label }], weeklyBars,
        onLightTaskbar: false, logoColors: true, displayMode: "used",
        style: style({ lineModes: { codex: "sessionDaily" } }),
      })[0]!.lines.map((line) => line.text)
    expect(lines([{ id: "codex", fraction: 0.1, label: "Weekly", weekly: true }], "Credits")).toEqual(["30%", "--"])
    expect(lines([{ id: "codex", fraction: 0.3, label: "Monthly" }], "Monthly")).toEqual(["30%"])
  })

  it("places the session above Today and optionally labels each value", () => {
    const patch = { lineModes: { claude: "sessionDaily", codex: "sessionDaily" } } as const
    expect(build(patch)[0].lines.map((line) => line.text)).toEqual(["58%", "--"])
    const [claude, codex] = build({ ...patch, showLineLabels: true, showPercentSign: false })
    expect(claude.lines.map((line) => line.text)).toEqual(["H 58", "T --"])
    expect(codex.lines.map((line) => line.text)).toEqual(["T --"])
    expect(build({ showLineLabels: true })[0].lines.map((line) => line.text)).toEqual(["H 58%", "W 12%"])
    expect(normalizeTaskbarStripStyle({ ...patch, showLineLabels: true })).toMatchObject({
      ...patch, showLineLabels: true,
    })
  })

  it("adds the time to each limit's reset when asked, and keeps the number alone as the value", () => {
    const nowMs = Date.UTC(2026, 0, 5)
    const progress = (label: string, used: number, resetsInMs?: number) => ({
      type: "progress" as const, label, used, limit: 100, format: { kind: "percent" as const },
      ...(resetsInMs === undefined ? {} : { resetsAt: new Date(nowMs + resetsInMs).toISOString() }),
    })
    const lines = (patch: Partial<TaskbarStripStyle>, weeklyResetsInMs?: number) =>
      buildTaskbarStripItems({
        order: ["claude"], pluginsMeta, nowMs,
        pluginStates: {
          claude: {
            data: {
              providerId: "claude", displayName: "Claude", iconUrl: "",
              lines: [progress("Session", 9, 13_500_000), progress("Weekly", 17, weeklyResetsInMs)],
            },
          },
        },
        primaryBars: [{ id: "claude", fraction: 0.09, label: "Session" }],
        weeklyBars: [{ id: "claude", fraction: 0.17, label: "Weekly", weekly: true }],
        onLightTaskbar: false, logoColors: true, displayMode: "used", rates: { claude: "98K/min" },
        style: style(patch),
      })[0]!.lines
    const texts = (...args: Parameters<typeof lines>) => lines(...args).map((line) => line.text)
    const week = 475_200_000 // 5 d 12 h
    expect(texts({}, week)).toEqual(["9% · 98K/min", "17%"])
    expect(texts({ showResetTime: true }, week)).toEqual(["9% · 3h 45m · 98K/min", "17% · 5d 12h"])
    expect(texts({ showResetTime: true, showLineLabels: true }, week)).toEqual(["H 9% · 3h 45m · 98K/min", "W 17% · 5d 12h"])
    expect(lines({ showResetTime: true, showLineLabels: true }, week).map((line) => line.value)).toEqual(["9%", "17%"])
    // No reset time, or one that has passed: the number alone.
    expect(texts({ showResetTime: true })[1]).toBe("17%")
    expect(texts({ showResetTime: true }, -1000)[1]).toBe("17%")
    expect(normalizeTaskbarStripStyle({ showResetTime: true }).showResetTime).toBe(true)
    expect(normalizeTaskbarStripStyle({ showResetTime: "yes" }).showResetTime).toBe(false)
  })

  it("shows session, weekly or both per provider, and can drop the % sign", () => {
    const texts = (patch: Partial<TaskbarStripStyle>) => build({ colorMode: "off", ...patch })[0]!.lines.map((line) => line.text)
    expect(texts({ lineModes: { claude: "session" } })).toEqual(["58%"])
    expect(texts({ lineModes: { claude: "weekly" }, showPercentSign: false })).toEqual(["12"])
    expect(texts({ lineModes: {} })).toEqual(["58%", "12%"])
    // Codex has one line: every mode shows it.
    expect(build({ lineModes: { codex: "session" } })[1]!.lines).toHaveLength(1)
  })

  it("colors along the chosen scale from the text color up to red", () => {
    const [claude, codex] = build({ colorMode: "heat" })
    expect(claude!.lines[1]!.color).not.toBe("#ffffff") // 12% is already on its way to yellow
    expect(codex!.lines[0]!.color).toBe("#ef4444") // 95% = the scale's red
  })

  it("on a light taskbar: black text, and scale colors darkened until they read", () => {
    expect(build({ colorMode: "off" }, "used", true)[0]!.lines[0]!.color).toBe("#000000")
    const [claude] = build({ colorMode: "heat" }, "used", true)
    const yellowish = colorOnScale(TASKBAR_STRIP_COLOR_SCALES.heat, 58, "#000000")
    expect(readableBrandColor(yellowish, true)).toBeUndefined() // would vanish on white
    expect(claude!.lines[0]!.color).not.toBe(yellowish)
    expect(readableBrandColor(claude!.lines[0]!.color, true)).toBeDefined()
  })

  // Issue #81: DeepSeek reports a balance, not a share used, so it has no percent line.
  describe("a provider with only a text line", () => {
    const deepseek = meta("deepseek", undefined, {
      primaryCandidates: [],
      lines: [
        { type: "text", label: "Detail note", scope: "detail" },
        { type: "text", label: "Balance", scope: "overview" },
      ],
    })
    const balance = (value: string) =>
      ({ deepseek: { data: { lines: [{ type: "text", label: "Balance", value }] } as PluginOutput } })
    const items = (pluginStates: Parameters<typeof buildTaskbarStripItems>[0]["pluginStates"], moneyText?: (text: string) => string) =>
      buildTaskbarStripItems({
        order: ["deepseek", "claude"],
        primaryBars: [{ id: "claude", fraction: 0.58, label: "Session" }],
        weeklyBars: [],
        pluginsMeta: [...pluginsMeta, deepseek],
        pluginStates,
        onLightTaskbar: false,
        logoColors: true,
        displayMode: "used",
        style: style({ colorMode: "thresholds", warnAt: 1, textColor: "#00ff00" }),
        moneyText,
      })

    it("shows its overview value in the strip's order, in the text color", () => {
      const built = items(balance("$9.33"))
      expect(built.map((item) => item.lines.map((line) => line.text))).toEqual([["$9.33"], ["58%"]])
      // No share used to color by.
      expect(built[0]!.lines[0]!.color).toBe("#00ff00")
      expect(built[0]!.iconUrl).toBe(deepseek.iconUrl)
    })

    it("shows the value as the card does, and -- until there is one", () => {
      expect(items(balance("$9.33"), (text) => text.replace("$9.33", "€8.60"))[0]!.lines[0]!.text).toBe("€8.60")
      expect(items({})[0]!.lines).toEqual([{ text: "--", color: "#00ff00" }])
    })

    it("draws one short line: control characters dropped, a long value cut", () => {
      const bell = String.fromCharCode(7)
      expect(items(balance(`$9${bell}.33\n`))[0]!.lines[0]!.text).toBe("$9.33")
      const long = items(balance("Balance is 1,234,567.89 US dollars"))[0]!.lines[0]!.text
      expect(long).toBe("Balance is 1,23…")
      expect(items(balance(bell))[0]!.lines[0]!.text).toBe("--")
    })

    it("keeps a provider that has a percent line on its percent, whatever text it also reports", () => {
      const claudeWithText = meta("claude", "#DE7356", { lines: [{ type: "text", label: "Today", scope: "overview" }] })
      const built = buildTaskbarStripItems({
        order: ["claude"],
        primaryBars: [{ id: "claude", fraction: 0.58, label: "Session" }],
        weeklyBars: [],
        pluginsMeta: [claudeWithText],
        pluginStates: { claude: { data: { lines: [{ type: "text", label: "Today", value: "$4.20" }] } as PluginOutput } },
        onLightTaskbar: false,
        logoColors: true,
        displayMode: "used",
        style: style(),
      })
      expect(built[0]!.lines.map((line) => line.text)).toEqual(["58%"])
    })

    it("is left out when it declares no overview text line either", () => {
      const bare = meta("deepseek", undefined, { primaryCandidates: [], lines: [{ type: "text", label: "Detail note", scope: "detail" }] })
      const built = buildTaskbarStripItems({
        order: ["deepseek", "claude"],
        primaryBars: [{ id: "claude", fraction: 0.58, label: "Session" }],
        weeklyBars: [],
        pluginsMeta: [...pluginsMeta, bare],
        pluginStates: balance("$9.33"),
        onLightTaskbar: false,
        logoColors: true,
        displayMode: "used",
        style: style(),
      })
      expect(built).toHaveLength(1)
      expect(stripTextLabel(bare)).toBeUndefined()
      expect(stripTextLabel(deepseek)).toBe("Balance")
      // A provider with a percent line never falls back to text.
      expect(stripTextLabel(meta("claude", undefined, { lines: [{ type: "text", label: "Today", scope: "overview" }] }))).toBeUndefined()
    })
  })
})

describe("readableOnTaskbar", () => {
  it("keeps colors that already read and moves the rest toward black or white", () => {
    expect(readableOnTaskbar("#ef4444", false)).toBe("#ef4444")
    expect(readableOnTaskbar("#000000", true)).toBe("#000000")
    const onWhite = readableOnTaskbar("#facc15", true)
    expect(onWhite).not.toBe("#facc15")
    expect(readableBrandColor(onWhite, true)).toBe(onWhite)
  })
})

describe("colorOnScale", () => {
  const scale = [[0, "base"], [50, "#ffff00"], [100, "#ff0000"]] as const

  it("starts at the text color and blends between stops", () => {
    expect(colorOnScale(scale, 0, "#ffffff")).toBe("#ffffff")
    expect(colorOnScale(scale, 25, "#ffffff")).toBe("#ffff80")
    expect(colorOnScale(scale, 75, "#ffffff")).toBe("#ff8000")
    expect(colorOnScale(scale, 120, "#ffffff")).toBe("#ff0000")
  })
})

describe("stripPluginSettings", () => {
  const settings = { order: ["claude", "codex", "zai", "cursor"], disabled: ["zai"] }

  it("uses the strip's own order and skips disabled providers", () => {
    expect(stripPluginSettings(["cursor", "zai", "claude"], settings)).toEqual({
      order: ["cursor", "claude"],
      disabled: [],
      focusId: null,
    })
  })

  it("defaults to the enabled providers in nav order", () => {
    expect(stripPluginSettings(null, settings).order).toEqual(["claude", "codex", "cursor"])
  })

  it("puts the followed tool's card first, even one the strip doesn't list", () => {
    expect(stripPluginSettings(["cursor", "claude"], settings, "claude")).toEqual({
      order: ["claude", "cursor"],
      disabled: [],
      focusId: "claude",
    })
    expect(stripPluginSettings(["cursor"], settings, "codex").order).toEqual(["codex", "cursor"])
    // A disabled provider, or a tool without a card, changes nothing.
    expect(stripPluginSettings(["cursor"], settings, "zai")).toEqual({ order: ["cursor"], disabled: [], focusId: null })
    expect(stripPluginSettings(["cursor"], settings, "kiro").focusId).toBeNull()
  })

  it("counts a running tool only when one of the strip's cards stands for it", () => {
    expect(stripToolRunning(["claude"], ["codex", "claude-1a2b3c4d"])).toBe(true)
    expect(stripToolRunning(["copilot", "kimi"], ["codex", "kimi-api"])).toBe(false)
    expect(stripToolRunning([], ["claude"])).toBe(false)
    // A WSL login's CLI can't be seen from Windows: its card keeps the strip up.
    expect(stripToolRunning([], ["codex", "claude-wsl-0011aabb"])).toBe(true)
    expect(normalizeTaskbarStripStyle(undefined).onlyWhileRunning).toBe(false)
    expect(normalizeTaskbarStripStyle({ onlyWhileRunning: true }).onlyWhileRunning).toBe(true)
  })

  it("follows a tool to an extra account's card, never to a WSL copy", () => {
    const enabled = ["cursor", "claude-wsl-0011aabb", "claude-1a2b3c4d"]
    expect(followedCard("claude", ["cursor"], enabled)).toBe("claude-1a2b3c4d")
    // The card the strip already shows wins.
    expect(followedCard("claude", ["claude-1a2b3c4d", "claude"], ["claude", "claude-1a2b3c4d"])).toBe("claude-1a2b3c4d")
    expect(followedCard("claude", [], ["claude-wsl-0011aabb"])).toBeNull()
    expect(followedCard(null, ["claude"], ["claude"])).toBeNull()
    // Another provider sharing the prefix isn't an account of it.
    expect(followedCard("kimi", ["kimi-api", "kimi"], ["kimi-api", "kimi"])).toBe("kimi")
    expect(followedCard("kimi", ["kimi-api"], ["kimi-api"])).toBeNull()
  })
})

describe("agent activity on the strip", () => {
  it("marks a working or waiting card with a dot in Windows' colors, both lines for the followed one", () => {
    const now = Date.parse("2026-11-15T12:00:00Z")
    const items = buildTaskbarStripItems({
      order: ["claude", "codex"],
      pluginStates: {
        codex: {
          data: {
            lines: [
              { type: "progress", label: "Session", used: 40, limit: 100, format: { kind: "percent" }, resetsAt: new Date(now + 2 * 3_600_000).toISOString() },
            ],
          } as unknown as PluginOutput,
        },
      },
      nowMs: now,
      primaryBars: [
        { id: "claude", fraction: 0.58, label: "Session" },
        { id: "codex", fraction: 0.4, label: "Session" },
      ],
      weeklyBars: [
        { id: "claude", fraction: 0.12, label: "Weekly", weekly: true },
        { id: "codex", fraction: 0.2, label: "Weekly", weekly: true },
      ],
      pluginsMeta,
      onLightTaskbar: false,
      logoColors: true,
      displayMode: "used",
      style: style({ lineModes: { claude: "session", codex: "session" } }),
      activity: { claude: "waiting", codex: "busy" },
      focusId: "codex",
    })
    expect(items.map((item) => item.dot)).toEqual(["#FCE100", "#6CCB5F"])
    expect(items.map((item) => item.lines.length)).toEqual([1, 2])
    // The followed card in detail: each line's name, its number and the time to its reset.
    expect(items[1]!.lines.map((line) => [line.text, line.value])).toEqual([
      ["Session 40% · 2h 0m", "40%"],
      ["Weekly 20%", "20%"],
    ])
    expect(items[0]!.lines[0]!.value).toBeUndefined()
    expect(build()[0]!.dot).toBeUndefined()
    const svg = makeTaskbarStripSvg({ items, style: style(), scale: 1 }).svg
    expect(svg.match(/<circle /g)).toHaveLength(2)
  })

  it("puts a card's live token rate after its first number", () => {
    const items = buildTaskbarStripItems({
      order: ["claude", "codex"],
      primaryBars: [
        { id: "claude", fraction: 0.58, label: "Session" },
        { id: "codex", fraction: 0.4, label: "Session" },
      ],
      weeklyBars: [
        { id: "claude", fraction: 0.12, label: "Weekly", weekly: true },
        { id: "codex", fraction: 0.2, label: "Weekly", weekly: true },
      ],
      pluginsMeta,
      onLightTaskbar: false,
      logoColors: true,
      displayMode: "used",
      style: style(),
      rates: { claude: "12K/min" },
    })
    expect(items.map((item) => item.lines.map((line) => line.text))).toEqual([
      ["58% · 12K/min", "12%"],
      ["40%", "20%"],
    ])
  })
})

describe("makeTaskbarStripSvg", () => {
  const item = { id: "claude", iconUrl: "data:x", logoColor: "white", lines: [{ text: "58%", color: "white" }, { text: "12%", color: "red" }] }

  it("puts a desktop widget's items on a padded plate, still clickable at 0 %", () => {
    const bare = makeTaskbarStripSvg({ items: [item], style: style(), scale: 1 })
    const plated = makeTaskbarStripSvg({ items: [item], style: style(), scale: 1, plate: { color: "#000000", opacity: 0 } })
    expect(plated.width).toBe(bare.width + 20)
    expect(plated.svg).toContain('rx="8" fill="#000000" fill-opacity="0.004"')
    expect(makeTaskbarStripSvg({ items: [item], style: style(), scale: 1, plate: { color: "#ffffff", opacity: 0.6 } }).svg).toContain(
      'fill="#ffffff" fill-opacity="0.6"'
    )
  })

  it("lays items out left to right with their lines", () => {
    const one = makeTaskbarStripSvg({ items: [item], style: style(), scale: 1 })
    const two = makeTaskbarStripSvg({ items: [item, { ...item, lines: [item.lines[0]!] }], style: style(), scale: 1 })
    expect(two.width).toBeGreaterThan(one.width)
    expect(one.height).toBe(40)
    expect(one.svg.match(/<text /g)).toHaveLength(2)
    expect(one.svg).toContain('fill="red"')
  })

  it("stacks a column widget's items, as wide as the widest", () => {
    const items = [item, { ...item, lines: [{ text: "100%", color: "white" }] }]
    const row = makeTaskbarStripSvg({ items, style: style(), scale: 1 })
    const column = makeTaskbarStripSvg({ items, style: style(), scale: 1, column: true })
    expect(column.height).toBe(80)
    expect(column.width).toBeLessThan(row.width)
    expect(column.svg).toContain('y="49"') // the second logo, a row down
  })

  it("draws a bar under each percent, filled as far as the number says, and leaves text values bare", () => {
    const lines = [
      { text: "50%", color: "#ff0000", fill: 0.5 },
      { text: "$9", color: "white" },
    ]
    const drawn = makeTaskbarStripSvg({ items: [{ ...item, lines }], style: style(), scale: 1, bars: true })
    const bars = [...drawn.svg.matchAll(/<rect x="\d+" y="\d+" width="(\d+)" height="2"[^>]*>/g)]
    expect(bars).toHaveLength(2) // track and fill, for the percent only
    expect(Number(bars[1]![1])).toBe(Math.round(Number(bars[0]![1]) / 2))
    expect(bars[0]![0]).toContain('fill-opacity="0.25"')
    expect(drawn.height).toBeGreaterThanOrEqual(40)
    // Without bars the strip keeps its taskbar height and draws none.
    expect(makeTaskbarStripSvg({ items: [{ ...item, lines }], style: style(), scale: 1 }).svg).not.toContain('height="2"')
  })

  it("keeps the strip's bars off until chosen, and inside the 48 px taskbar at every font size", () => {
    expect(normalizeTaskbarStripStyle({}).bars).toBe(false)
    expect(normalizeTaskbarStripStyle({ bars: "yes" }).bars).toBe(false)
    expect(normalizeTaskbarStripStyle({ bars: true }).bars).toBe(true)
    const lines = [0.2, 0.7].map((fill) => ({ text: "50%", color: "white", fill }))
    const height = (fontSize: number, scale = 1) =>
      makeTaskbarStripSvg({ items: [{ ...item, lines }], style: style({ fontSize }), scale, bars: true }).height
    expect(height(12)).toBe(40)
    for (const scale of [1, 1.25, 1.5, 1.75, 2, 3]) expect(height(15, scale)).toBeLessThanOrEqual(48 * scale)
  })

  // A text value comes from a plugin: markup in it must stay text, or the image fails to load.
  it("escapes line text", () => {
    const strip = makeTaskbarStripSvg({
      items: [{ ...item, lines: [{ text: `A&B <rect/> "9"`, color: "white" }] }],
      style: style(),
      scale: 1,
    })
    expect(strip.svg).toContain("A&amp;B &lt;rect/&gt; &quot;9&quot;")
    expect(strip.svg).not.toContain("<rect/>")
    expect(new DOMParser().parseFromString(strip.svg, "image/svg+xml").querySelector("parsererror")).toBeNull()
  })

  it("uses the chosen font, size and weight, scaled for the display", () => {
    const strip = makeTaskbarStripSvg({ items: [item], style: style({ font: "cascadia", fontSize: 14, bold: false }), scale: 1.5 })
    expect(strip.height).toBe(60)
    expect(strip.svg).toContain("Cascadia Mono")
    expect(strip.svg).toContain('font-size="21"')
    expect(strip.svg).toContain('font-weight="400"')
    expect(strip.svg).toContain('fill-opacity="0.004"')
  })
})

describe("normalizeTaskbarStripStyle", () => {
  it("preserves old placement and validates saved positions and offsets", () => {
    expect(normalizeTaskbarStripStyle({}).position).toBe("right")
    expect(normalizeTaskbarStripStyle({}).offset).toBe(8)
    expect(normalizeTaskbarStripStyle({ position: "left", offset: 120 })).toMatchObject({ position: "left", offset: 120 })
    expect(normalizeTaskbarStripStyle({ position: "center", offset: -1 })).toMatchObject({ position: "right", offset: 8 })
    for (const offset of [NaN, Infinity, 1.5, 4097, "20", null]) {
      expect(normalizeTaskbarStripStyle({ offset }).offset).toBe(8)
    }
    for (const offset of [0, 4096]) expect(normalizeTaskbarStripStyle({ offset }).offset).toBe(offset)
  })

  it("shows the live token rate only when turned on", () => {
    expect(normalizeTaskbarStripStyle({}).tokenRate).toBe(false)
    expect(normalizeTaskbarStripStyle({ tokenRate: "yes" }).tokenRate).toBe(false)
    expect(normalizeTaskbarStripStyle({ tokenRate: true }).tokenRate).toBe(true)
  })

  it("keeps valid fields and replaces broken ones", () => {
    const stored = {
      font: "comic-sans",
      fontSize: 13,
      textColor: "blue",
      warnAt: 250,
      providers: ["a", 1, "b"],
      bold: false,
      lineModes: { claude: "weekly", extra: "daily", codex: "sideways" },
    }
    expect(normalizeTaskbarStripStyle(stored)).toEqual({
      ...DEFAULT_TASKBAR_STRIP_STYLE,
      fontSize: 13,
      bold: false,
      providers: ["a", "b"],
      lineModes: { claude: "weekly", extra: "daily" },
      // Saved without a color mode: from before they existed (below).
      colorMode: "heat",
    })
    expect(normalizeTaskbarStripStyle({ usageColors: false }).colorMode).toBe("off")
    // Saved before color modes with colors on (their default then): they stay on.
    expect(normalizeTaskbarStripStyle({ usageColors: true }).colorMode).toBe("heat")
    expect(normalizeTaskbarStripStyle({ fontSize: 13 }).colorMode).toBe("heat")
    // Nothing saved: today's default.
    expect(normalizeTaskbarStripStyle(undefined).colorMode).toBe("off")
    expect(normalizeTaskbarStripStyle(undefined)).toEqual(DEFAULT_TASKBAR_STRIP_STYLE)
  })
})

describe("taskbar strip monitors", () => {
  it("keeps the mode or valid picked monitors, and falls back to the main taskbar", () => {
    expect(normalizeTaskbarStripStyle({ monitors: "all" }).monitors).toBe("all")
    expect(normalizeTaskbarStripStyle({ monitors: "left" }).monitors).toBe("primary")
    expect(normalizeTaskbarStripStyle({ monitors: [] }).monitors).toBe("primary")
    expect(
      normalizeTaskbarStripStyle({
        monitors: [{ id: "AUSAA1D#UID1", name: "XG27" }, { id: "", name: "x" }, { id: 5, name: "y" }, "GSM5B55#UID2"],
      }).monitors
    ).toEqual([{ id: "AUSAA1D#UID1", name: "XG27" }])
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `M#UID${i}`, name: `M${i}` }))
    expect((normalizeTaskbarStripStyle({ monitors: many }).monitors as unknown[]).length).toBe(16)
  })

  it("sends the mode or just the ids to the host", () => {
    expect(stripMonitorsArg("primary")).toBe("primary")
    expect(stripMonitorsArg([{ id: "A#UID1", name: "A" }, { id: "B#UID2", name: "B" }])).toEqual(["A#UID1", "B#UID2"])
  })

  it("accepts only sane, distinct DPIs from the host", () => {
    expect(normalizeStripDpis([144, 96, 144, 1000, 12, 120.5])).toEqual([96, 144])
    expect(normalizeStripDpis([])).toBeNull()
    expect(normalizeStripDpis("96")).toBeNull()
  })
})
