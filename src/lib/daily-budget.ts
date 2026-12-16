import type { MetricLine } from "@/lib/plugin-types"

const DAY_MS = 86_400_000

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

  const remaining = Date.parse(line.resetsAt) - nowMs
  if (!(remaining > 0 && remaining <= 7 * DAY_MS)) return undefined
  const used = line.used / line.limit
  if (!Number.isFinite(used) || used < 0) return undefined

  // Each full day after today gets a seventh. Earlier savings or overspending carry over.
  const day = 8 - Math.ceil(remaining / DAY_MS)
  if (!shares) return { left: Math.max(0, day / 7 - used), allowance: 1 / 7 }

  // Label each reset-relative interval by its starting weekday in local time.
  const first = (new Date(line.resetsAt).getDay() + 6) % 7
  const allowance = shares[(first + day - 1) % 7] / 100
  if (!allowance) return { left: 0, allowance }
  let unlocked = 0
  for (let i = 0; i < day; i++) unlocked += shares[(first + i) % 7]
  return { left: Math.max(0, unlocked / 100 - used), allowance }
}
