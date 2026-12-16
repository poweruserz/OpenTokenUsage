import type { MetricLine } from "@/lib/plugin-types"

const DAY_MS = 86_400_000

/** Share of the weekly limit still spendable through the current reset-relative day. */
export function dailyBudgetLeft(line: MetricLine | undefined, nowMs: number): number | undefined {
  if (line?.type !== "progress" || !line.resetsAt || !(line.limit > 0)) return undefined
  if (line.periodDurationMs != null && line.periodDurationMs !== 7 * DAY_MS) return undefined

  const remaining = Date.parse(line.resetsAt) - nowMs
  if (!(remaining > 0 && remaining <= 7 * DAY_MS)) return undefined
  const used = line.used / line.limit
  if (!Number.isFinite(used) || used < 0) return undefined

  // Each full day after today gets a seventh. Earlier savings or overspending carry over.
  const day = 8 - Math.ceil(remaining / DAY_MS)
  return Math.max(0, day / 7 - used)
}
