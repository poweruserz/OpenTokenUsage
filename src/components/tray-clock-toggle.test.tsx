import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { invoke } from "@tauri-apps/api/core"
import { TrayClockToggle } from "./tray-clock-toggle"

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }))

it("reads Windows before changing the app icon in either direction", async () => {
  vi.mocked(invoke).mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  render(<TrayClockToggle />)
  const toggle = screen.getByRole("checkbox")
  await waitFor(() => expect(toggle).toBeChecked())
  expect(invoke).toHaveBeenCalledWith("tray_clock_visibility", { visible: null })
  fireEvent.click(toggle)
  await waitFor(() => expect(toggle).not.toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: false })
  fireEvent.click(toggle)
  await waitFor(() => expect(toggle).toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: true })
})

it("refreshes the Windows preference on focus without writing or remounting", async () => {
  vi.mocked(invoke).mockClear().mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  const { unmount } = render(<TrayClockToggle />)
  const toggle = screen.getByRole("checkbox")
  await waitFor(() => expect(toggle).toBeChecked())
  fireEvent.focus(window)
  await waitFor(() => expect(toggle).not.toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: null })
  unmount()
  fireEvent.focus(window)
  expect(invoke).toHaveBeenCalledTimes(2)
})
