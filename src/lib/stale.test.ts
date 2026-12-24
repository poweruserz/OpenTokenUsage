import { describe, expect, it } from "vitest"
import { makeEdgeRailSvg } from "@/lib/edge-rail"
import type { PluginMeta, PluginOutput } from "@/lib/plugin-types"
import { DEFAULT_TASKBAR_STRIP_STYLE } from "@/lib/settings"
import { STALE_AFTER_MS, STALE_OPACITY, anyStaleSince, staleKey, staleSince } from "@/lib/stale"
import { buildTaskbarStripItems, makeTaskbarStripSvg } from "@/lib/taskbar-strip"
import { widgetTooltip } from "@/lib/desktop-widgets"
import { getTrayPrimaryBars } from "@/lib/tray-primary-progress"
import { buildProviderTrayIconSpecs } from "@/lib/tray-provider-icons"
import { makeTrayBarsSvg } from "@/lib/tray-bars-icon"
import { formatTrayTooltip } from "@/lib/tray-tooltip"

const HOUR = 3_600_000
const now = Date.now()
const iso = (ms: number) => new Date(ms).toISOString()
const FADED = `fill-opacity="${STALE_OPACITY}"`

const output = (resetsAt?: string, patch: Partial<PluginOutput> = {}) =>
  ({
    providerId: "claude",
    displayName: "Claude",
    iconUrl: "",
    lines: [{ type: "progress", label: "Session", used: 40, limit: 100, format: { kind: "percent" }, resetsAt }],
    ...patch,
  }) as PluginOutput

const state = (patch: Partial<{ data: PluginOutput | null; error: string | null; lastUpdatedAt: number | null }> = {}) => ({
  data: output(),
  loading: false,
  error: null as string | null,
  lastUpdatedAt: now as number | null,
  ...patch,
})

describe("staleSince", () => {
  it("leaves a fresh value and a single lost check alone", () => {
    expect(staleSince(state(), null, now)).toBeUndefined()
    expect(staleSince(state({ error: "Offline", lastUpdatedAt: now - STALE_AFTER_MS + 1000 }), null, now)).toBeUndefined()
    // Checked seldom, but the last check worked.
    expect(staleSince(state({ lastUpdatedAt: now - 5 * HOUR }), null, now)).toBeUndefined()
    expect(staleSince(state({ data: null, error: "Offline" }), null, now)).toBeUndefined()
  })

  it("counts from the last good check once checks keep failing", () => {
    const at = now - 3 * HOUR
    expect(staleSince(state({ error: "Offline", lastUpdatedAt: at }), null, now)).toBe(at)
    // Still while the next check loads, which clears the error.
    expect(staleSince({ ...state({ lastUpdatedAt: at }), failing: true }, null, now)).toBe(at)
    // A stopped WSL card keeps its last answer without an error.
    const wsl = output(undefined, { providerId: "claude-wsl-1a2b3c4d", staleSince: at })
    expect(staleSince(state({ data: wsl, lastUpdatedAt: at }), null, now)).toBe(at)
    // Claude and Muse read their endpoint seldom: an answer kept from the last good read is no failure.
    expect(staleSince(state({ data: output(undefined, { staleSince: at }), lastUpdatedAt: at }), null, now)).toBeUndefined()
  })

  it("counts a value whose limit has reset since the last check, not a past reset the provider reports", () => {
    const at = now - HOUR
    expect(staleSince(state({ lastUpdatedAt: at }), iso(now - HOUR / 2), now)).toBe(at)
    expect(staleSince(state({ lastUpdatedAt: at }), iso(now - 60_000), now)).toBeUndefined()
    expect(staleSince(state({ lastUpdatedAt: at }), iso(now - 2 * HOUR), now)).toBeUndefined()
    expect(staleSince(state({ lastUpdatedAt: at }), "not a date", now)).toBeUndefined()
  })
})

describe("anyStaleSince", () => {
  it("finds a provider's old value whichever line it is", () => {
    const at = now - HOUR
    expect(anyStaleSince(state({ data: output(iso(now - HOUR / 2)), lastUpdatedAt: at }), now)).toBe(at)
    expect(anyStaleSince(state({ data: output(iso(now + HOUR)), lastUpdatedAt: at }), now)).toBeUndefined()
    expect(anyStaleSince(undefined, now)).toBeUndefined()
  })
})

describe("staleKey", () => {
  it("changes when time alone makes a value old", () => {
    const states = { claude: state({ data: output(iso(now + 60_000)) }) }
    expect(staleKey(states, now)).toBe("")
    expect(staleKey(states, now + 10 * 60_000)).toBe("claude:1:10m ago")
    expect(staleKey(states, now + 2 * HOUR)).toBe("claude:1:2h ago")
  })
})

describe("stale values outside the panel", () => {
  const pluginsMeta = [
    { id: "claude", name: "Claude", iconUrl: "data:,", lines: [], primaryCandidates: ["Session"] },
    { id: "deepseek", name: "DeepSeek", iconUrl: "data:,", lines: [{ type: "text", label: "Balance", scope: "overview" }], primaryCandidates: [] },
  ] as unknown as PluginMeta[]
  const balance = { ...output(), lines: [{ type: "text", label: "Balance", value: "$5.00" }] } as PluginOutput
  const draw = (patch: Parameters<typeof state>[0]) => {
    const pluginStates = { claude: state(patch), deepseek: state({ ...patch, data: balance }) }
    const order = ["claude", "deepseek"]
    const bars = getTrayPrimaryBars({ pluginsMeta, pluginSettings: { order, disabled: [] }, pluginStates, displayMode: "used", nowMs: now })
    const items = buildTaskbarStripItems({
      order,
      primaryBars: bars,
      weeklyBars: [],
      pluginsMeta,
      pluginStates,
      onLightTaskbar: false,
      logoColors: false,
      displayMode: "used",
      style: DEFAULT_TASKBAR_STRIP_STYLE,
      nowMs: now,
    })
    const [icon] = buildProviderTrayIconSpecs({ bars, pluginsMeta, style: "logos", sizePx: 16, onLightTaskbar: false, logoColors: false })
    return {
      strip: makeTaskbarStripSvg({ items, style: DEFAULT_TASKBAR_STRIP_STYLE, scale: 1 }).svg,
      rail: makeEdgeRailSvg({
        items,
        scale: 1,
        measure: () => 10,
        fontCss: "x",
        plate: { color: "#000000", opacity: 1 },
        gradient: null,
        text: "#ffffff",
        rings: {},
        today: null,
        rate: null,
        pinned: false,
        horizontal: false,
      }).svg,
      widget: widgetTooltip(items, { pluginsMeta, pluginStates, nowMs: now, workdays: false }),
      tray: makeTrayBarsSvg({ bars, sizePx: 32, style: "percent", percentText: "40" }),
      trayBars: makeTrayBarsSvg({ bars, sizePx: 32 }),
      trayTooltip: formatTrayTooltip(bars, pluginsMeta),
      ring: icon!.svg,
      ringTooltip: icon!.tooltip,
    }
  }

  it("fades them and gives their age", () => {
    const old = draw({ error: "Not logged in", lastUpdatedAt: now - 3 * HOUR })
    // Both the percent and the balance.
    expect(old.strip.split(FADED)).toHaveLength(3)
    expect(old.rail).toContain(FADED)
    expect(old.tray).toContain(FADED)
    expect(old.trayBars).toContain(`<g opacity="${STALE_OPACITY}">`)
    expect(old.ring).toContain(`<g opacity="${STALE_OPACITY}">`)
    expect(old.widget).toContain("Session: 40% · Updated 3h ago")
    expect(old.trayTooltip).toContain("Claude: 40% (3h ago)")
    expect(old.ringTooltip).toContain("Session: 40% (3h ago)")
  })

  it("leaves current ones as they were", () => {
    for (const text of Object.values(draw({}))) {
      expect(text).not.toContain(String(STALE_OPACITY))
      expect(text).not.toContain("ago")
    }
  })
})
