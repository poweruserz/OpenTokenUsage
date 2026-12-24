import { create } from "zustand"
import type { ActiveView } from "@/components/side-nav"

type AppUiStore = {
  activeView: ActiveView
  settingsPage: typeof import("@/pages/settings").SettingsPage | null
  showAbout: boolean
  setActiveView: (view: ActiveView) => Promise<void>
  setShowAbout: (value: boolean) => void
  resetState: () => void
}

const initialState = {
  activeView: "home" as ActiveView,
  showAbout: false,
  settingsPage: null,
}

let navigation = 0

export const useAppUiStore = create<AppUiStore>((set, get) => ({
  ...initialState,
  setActiveView: async (view) => {
    const request = ++navigation
    if (view !== "settings" || get().settingsPage) {
      set({ activeView: view })
      return
    }

    // The panel resizes to its content. Keep the current view until Settings can render.
    let settingsPage = null
    try {
      settingsPage = (await import("@/pages/settings")).SettingsPage
    } catch (error) {
      console.error("Failed to load Settings:", error)
    }
    if (request === navigation) set({ activeView: view, settingsPage })
  },
  setShowAbout: (value) => set({ showAbout: value }),
  resetState: () => {
    navigation++
    set(initialState)
  },
}))
