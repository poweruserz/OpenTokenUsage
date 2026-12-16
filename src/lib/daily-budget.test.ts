import { describe, expect, it } from "vitest"
import { dailyBudget, normalizeDailyShares, WEEKDAYS } from "./daily-budget"

const day = 86_400_000
const weekly = {
  type: "progress", label: "Weekly", format: { kind: "percent" },
  used: 0, limit: 700, resetsAt: new Date(7 * day).toISOString(),
} as const

const dailyBudgetLeft = (...args: Parameters<typeof dailyBudget>) => dailyBudget(...args)?.left

describe("dailyBudget", () => {
  const reset = new Date(2026, 0, 14, 12).getTime() // Wednesday at noon, local time
  const start = reset - 7 * day
  const data = { ...weekly, resetsAt: new Date(reset).toISOString() }

  it("skips weekends and carries Friday savings into Monday", () => {
    expect(dailyBudgetLeft(data, start, WEEKDAYS)).toBe(0.2)
    expect(dailyBudgetLeft(data, start + 3 * day, WEEKDAYS)).toBe(0)
    expect(dailyBudgetLeft(data, start + 4 * day, WEEKDAYS)).toBe(0)
    expect(dailyBudgetLeft({ ...data, used: 350 }, start + 5 * day, WEEKDAYS)).toBeCloseTo(0.3)
  })

  it("uses local weekdays even when the week starts on Wednesday", () => {
    const shares = [10, 10, 30, 0, 20, 20, 10]
    expect(dailyBudget(data, start, shares)).toEqual({ left: 0.3, allowance: 0.3 })
    expect(dailyBudgetLeft(data, start + day, shares)).toBe(0)
    expect(dailyBudgetLeft(data, start + 2 * day, shares)).toBe(0.5)
    expect(dailyBudgetLeft(data, reset - 1, shares)).toBe(1)
  })

  it("only accepts seven whole nonnegative percentages totaling 100", () => {
    expect(normalizeDailyShares(WEEKDAYS)).toEqual(WEEKDAYS)
    expect(normalizeDailyShares([100])).toBeNull()
    expect(normalizeDailyShares([10, 10, 10, 10, 10, 10, 10])).toBeNull()
    expect(normalizeDailyShares([-1, 1, 100, 0, 0, 0, 0])).toBeNull()
    expect(normalizeDailyShares([0.5, 99.5, 0, 0, 0, 0, 0])).toBeNull()
  })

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
