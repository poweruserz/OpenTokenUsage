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
