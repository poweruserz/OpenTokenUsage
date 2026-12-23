import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { DailyBudgetSettings } from "./daily-budget-settings"

it("keeps the last valid schedule while editing daily percentages", () => {
  const onChange = vi.fn()
  render(<DailyBudgetSettings shares={null} onChange={onChange} />)
  const select = screen.getByRole("combobox")
  fireEvent.change(select, { target: { value: "weekdays" } })
  expect(onChange).toHaveBeenLastCalledWith([20, 20, 20, 20, 20, 0, 0])
  fireEvent.change(select, { target: { value: "custom" } })
  const days = screen.getAllByRole("spinbutton")
  expect(days).toHaveLength(7)
  onChange.mockClear()
  fireEvent.change(days[0], { target: { value: "25" } })
  expect(screen.getByRole("alert")).toBeInTheDocument()
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.change(days[1], { target: { value: "5" } })
  expect(onChange).toHaveBeenCalledWith([25, 5, 14, 14, 14, 14, 14])
  expect(screen.queryByRole("alert")).toBeNull()
  fireEvent.change(select, { target: { value: "all" } })
  expect(onChange).toHaveBeenLastCalledWith(null)
})
