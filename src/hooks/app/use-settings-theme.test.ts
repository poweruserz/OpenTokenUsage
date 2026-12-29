import { renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { useSettingsTheme } from "@/hooks/app/use-settings-theme"

const { loadThemeModeMock } = vi.hoisted(() => ({ loadThemeModeMock: vi.fn() }))

vi.mock("@/lib/settings", async () => ({
  ...(await vi.importActual<typeof import("@/lib/settings")>("@/lib/settings")),
  loadThemeMode: loadThemeModeMock,
}))

beforeEach(() => {
  loadThemeModeMock.mockReset().mockResolvedValue("light")
  vi.useFakeTimers({ now: new Date(2027, 0, 10, 23, 58, 30) })
})
afterEach(() => void vi.useRealTimers())

it("goes back to the user's own theme when the season ends while the app runs", async () => {
  const setThemeMode = vi.fn()
  renderHook(() => useSettingsTheme("christmas", setThemeMode))
  expect(document.documentElement.classList.contains("christmas")).toBe(true)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(setThemeMode).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(180_000)
  expect(setThemeMode).toHaveBeenCalledExactlyOnceWith("light")
})

it("leaves a Christmas theme picked after the season alone", async () => {
  vi.setSystemTime(new Date(2027, 0, 11))
  const setThemeMode = vi.fn()
  renderHook(() => useSettingsTheme("christmas", setThemeMode))
  await vi.advanceTimersByTimeAsync(120_000)
  expect(setThemeMode).not.toHaveBeenCalled()
})
