import type { MetricLine } from "@/lib/plugin-types"

const DAY_MS = 86_400_000
/** The strip's clock ticks once a minute, so it can be a little behind a window that just started. */
const CLOCK_SLACK_MS = 5 * 60_000

// Monday first. Null keeps the exact 1/7 split without rounding seven percentages.
export const WEEKDAYS = [20, 20, 20, 20, 20, 0, 0]

export function normalizeDailyShares(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== 7) return null
  if (!value.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) return null
  return value.reduce((sum, n) => sum + n, 0) === 100 ? value : null
}

/** Share of the weekly limit still spendable through the current reset-relative day. */
export function dailyBudget(
  line: MetricLine | undefined,
  nowMs: number,
  shares: number[] | null = null
): { left: number; allowance: number } | undefined {
  if (line?.type !== "progress" || !line.resetsAt || !(line.limit > 0)) return undefined
  if (line.periodDurationMs != null && line.periodDurationMs !== 7 * DAY_MS) return undefined

  // To the minute: Claude's reset time moves by milliseconds between reads, across the hour too.
  const reset = Math.round(Date.parse(line.resetsAt) / 60_000) * 60_000
  const remaining = reset - nowMs
  if (!(remaining > 0 && remaining <= 7 * DAY_MS + CLOCK_SLACK_MS)) return undefined
  const used = line.used / line.limit
  if (!Number.isFinite(used) || used < 0) return undefined

  // Each full day after today gets a seventh. Earlier savings or overspending carry over.
  const day = Math.max(1, 8 - Math.ceil(remaining / DAY_MS))
  if (!shares) return { left: Math.max(0, day / 7 - used), allowance: 1 / 7 }

  // A day counts as the local weekday that holds most of its 24 hours (split evenly: the one it starts on).
  const first = (new Date(reset - 6.5 * DAY_MS - 1).getDay() + 6) % 7
  const allowance = shares[(first + day - 1) % 7] / 100
  if (!allowance) return { left: 0, allowance }
  let unlocked = 0
  for (let i = 0; i < day; i++) unlocked += shares[(first + i) % 7]
  return { left: Math.max(0, unlocked / 100 - used), allowance }
}
