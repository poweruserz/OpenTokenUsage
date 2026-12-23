import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { invoke } from "@tauri-apps/api/core"
import { TrayClockToggle } from "./tray-clock-toggle"

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }))

it("reads Windows before changing the app icon in either direction", async () => {
  vi.mocked(invoke).mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  render(<TrayClockToggle />)
  const toggle = await screen.findByRole("checkbox")
  await waitFor(() => expect(toggle).toBeChecked())
  expect(invoke).toHaveBeenCalledWith("tray_clock_visibility", { visible: null })
  fireEvent.click(toggle)
  await waitFor(() => expect(toggle).not.toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: false })
  fireEvent.click(toggle)
  await waitFor(() => expect(toggle).toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: true })
})

it("shows nothing while Windows has no setting for the icon, and appears once it does", async () => {
  vi.mocked(invoke).mockClear().mockResolvedValueOnce(null).mockResolvedValueOnce(false)
  render(<TrayClockToggle />)
  await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1))
  expect(screen.queryByRole("checkbox")).toBeNull()
  fireEvent.focus(window)
  expect(await screen.findByRole("checkbox")).not.toBeChecked()
})

it("refreshes the Windows preference on focus without writing or remounting", async () => {
  vi.mocked(invoke).mockClear().mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  const { unmount } = render(<TrayClockToggle />)
  const toggle = await screen.findByRole("checkbox")
  await waitFor(() => expect(toggle).toBeChecked())
  fireEvent.focus(window)
  await waitFor(() => expect(toggle).not.toBeChecked())
  expect(invoke).toHaveBeenLastCalledWith("tray_clock_visibility", { visible: null })
  unmount()
  fireEvent.focus(window)
  expect(invoke).toHaveBeenCalledTimes(2)
})
