import { describe, expect, it } from "vitest"
import { dailyBudgetLeft } from "./daily-budget"

const day = 86_400_000
const weekly = {
  type: "progress", label: "Weekly", format: { kind: "percent" },
  used: 0, limit: 700, resetsAt: new Date(7 * day).toISOString(),
} as const

describe("dailyBudgetLeft", () => {
  it("unlocks a seventh every 24 hours and carries savings forward", () => {
    expect(dailyBudgetLeft(weekly, 0)).toBeCloseTo(1 / 7)
    expect(dailyBudgetLeft(weekly, day - 1)).toBeCloseTo(1 / 7)
    expect(dailyBudgetLeft(weekly, day)).toBeCloseTo(2 / 7)
    expect(dailyBudgetLeft({ ...weekly, used: 350 }, 6 * day)).toBe(0.5)
  })

  it("deducts excess spending from tomorrow without showing negative balances", () => {
    const spent = { ...weekly, used: 150 }
    expect(dailyBudgetLeft(spent, 0)).toBe(0)
    expect(dailyBudgetLeft(spent, day)).toBeCloseTo(50 / 700)
  })

  it("rejects invalid or expired windows", () => {
    expect(dailyBudgetLeft(weekly, 7 * day)).toBeUndefined()
    expect(dailyBudgetLeft(weekly, -1)).toBeUndefined()
    expect(dailyBudgetLeft({ ...weekly, resetsAt: "invalid" }, 0)).toBeUndefined()
    expect(dailyBudgetLeft({ ...weekly, periodDurationMs: day }, 0)).toBeUndefined()
    expect(dailyBudgetLeft({ ...weekly, limit: 0 }, 0)).toBeUndefined()
  })
})
