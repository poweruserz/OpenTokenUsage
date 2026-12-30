import { useEffect } from "react"
import { isTauri } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { isChristmasSeason, loadThemeMode, type ThemeMode } from "@/lib/settings"

export function useSettingsTheme(themeMode: ThemeMode, setThemeMode: (mode: ThemeMode) => void) {
  // The app runs for days: when the season ends, go back to the user's own theme without a restart.
  useEffect(() => {
    if (themeMode !== "christmas" || !isChristmasSeason()) return undefined
    const timer = window.setInterval(() => {
      if (isChristmasSeason()) return
      window.clearInterval(timer)
      loadThemeMode()
        .then(setThemeMode)
        .catch((error) => console.error("Failed to load theme mode:", error))
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [themeMode, setThemeMode])

  useEffect(() => {
    // Christmas is the dark theme with a string of lights and snow (`.christmas` in index.css).
    const dark = themeMode !== "light"
    const root = document.documentElement
    root.classList.toggle("dark", dark)
    // Dark is pure black (the `.oled` tokens in index.css).
    root.classList.toggle("oled", dark)
    root.classList.toggle("christmas", themeMode === "christmas")
    // Mica takes its tint from the window's theme, not the page's: without this a light page sits
    // on dark Mica whenever Windows itself is dark (and the other way round).
    if (isTauri()) {
      getCurrentWindow()
        .setTheme(dark ? "dark" : "light")
        .catch((error) => console.error("Failed to set the window theme:", error))
    }
  }, [themeMode])
}
