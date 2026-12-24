import { useCallback, useEffect, useRef } from "react"
import { create } from "zustand"
import type { PluginState } from "@/hooks/app/types"
import { isNotSetUpError } from "@/lib/plugin-errors"
import { savePluginSettings, saveProviderDetectionPending, type PluginSettings } from "@/lib/settings"
import { useAppPluginStore } from "@/stores/app-plugin-store"

/** The search for the user's tools, for the overview and Settings → Providers (`FindTools`). */
export const useDetectionStore = create<{
  running: boolean
  /** Turned on by the last search; null before one ends. */
  found: string[] | null
  /** The last search could not start. */
  failed: boolean
  /** Searches the providers that are off; null until the settings have loaded. */
  start: (() => void) | null
}>(() => ({ running: false, found: null, failed: false, start: null }))

type UseProviderDetectionArgs = {
  pluginSettings: PluginSettings | null
  pluginStates: Record<string, PluginState>
  setPluginSettings: (value: PluginSettings | null) => void
  setLoadingForPlugins: (ids: string[]) => void
  setErrorForPlugins: (ids: string[], error: string) => void
  startBatch: (pluginIds?: string[]) => Promise<string[] | undefined>
}

/** Never probed nor turned on here, only by the user: Muse Code's only quota source is its key endpoint. */
const MANUAL_ONLY = new Set(["muse"])

/** Usage, or any error but "nothing set up": an expired login or a 429 still means the user has it. */
function isFound(id: string, state: PluginState) {
  // Copilot signs in with the GitHub CLI's login, which any GitHub user has: only a Copilot plan proves Copilot.
  // A failed check keeps the data from before it: the error decides.
  if (id === "copilot") return !state.error && Boolean(state.data?.plan)
  return state.error ? !isNotSetUpError(state.error) : Boolean(state.data)
}

/**
 * A new install starts with every provider off and probes them all once: each plugin's own login
 * lookup is the detector, and what it finds is turned on. Once every provider is decided the
 * settings are saved and the bootstrap's `providerDetectionPending` flag cleared; a start cut short
 * (quit, crash, probes that can't start) leaves it set and detects again.
 */
export function useProviderDetection({
  pluginSettings,
  pluginStates,
  setPluginSettings,
  setLoadingForPlugins,
  setErrorForPlugins,
  startBatch,
}: UseProviderDetectionArgs) {
  const pending = useRef(new Set<string>())
  const turnedOn = useRef<string[]>([])

  const detectProviders = useCallback(
    async (allIds: string[]) => {
      // One the user already turned on (a detection cut short and run again) is probed like any enabled card.
      const disabled = new Set(useAppPluginStore.getState().pluginSettings?.disabled ?? allIds)
      const ids = allIds.filter((id) => !MANUAL_ONLY.has(id) || !disabled.has(id))
      for (const id of ids) pending.current.add(id)
      turnedOn.current = []
      useDetectionStore.setState({ running: ids.length > 0, found: ids.length > 0 ? null : [], failed: false })
      setLoadingForPlugins(ids)
      try {
        await startBatch(ids)
      } catch (error) {
        console.error("Failed to start provider detection:", error)
        pending.current.clear()
        setErrorForPlugins(ids, "Failed to start probe")
        useDetectionStore.setState({ running: false, failed: true })
      }
    },
    [setLoadingForPlugins, setErrorForPlugins, startBatch]
  )

  const ready = pluginSettings !== null
  useEffect(() => {
    if (!ready) return
    const start = () => {
      const disabled = useAppPluginStore.getState().pluginSettings?.disabled ?? []
      if (pending.current.size === 0) void detectProviders(disabled)
    }
    useDetectionStore.setState({ start })
    return () => useDetectionStore.setState({ start: null })
  }, [ready, detectProviders])

  // Runs on new results and on settings changes. Reads the store, not the render's copy: a WSL card
  // added meanwhile (`handlePluginsChanged`) must not be written over.
  useEffect(() => {
    const current = useAppPluginStore.getState().pluginSettings
    if (!current || pending.current.size === 0) return
    const found = new Set<string>()
    for (const id of [...pending.current]) {
      const state = pluginStates[id]
      // Turned on by the user meanwhile: theirs to decide.
      if (!current.disabled.includes(id)) pending.current.delete(id)
      else if (state && !state.loading) {
        pending.current.delete(id)
        if (isFound(id, state)) found.add(id)
      }
    }
    const next = found.size > 0 ? { ...current, disabled: current.disabled.filter((id) => !found.has(id)) } : current
    turnedOn.current.push(...found)
    if (next !== current) setPluginSettings(next)
    if (pending.current.size === 0) {
      useDetectionStore.setState({ running: false, found: turnedOn.current })
      void savePluginSettings(next)
        .then(() => saveProviderDetectionPending(false))
        .catch((error) => console.error("Failed to save detected providers:", error))
    }
  }, [pluginSettings, pluginStates, setPluginSettings])

  return { detectProviders }
}
