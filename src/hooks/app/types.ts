import type { PluginOutput } from "@/lib/plugin-types"

export type PluginState = {
  data: PluginOutput | null
  loading: boolean
  error: string | null
  /** The check before the one now loading failed: `error` is cleared while it loads. */
  failing?: boolean
  lastManualRefreshAt: number | null
  lastUpdatedAt: number | null
}
