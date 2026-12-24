import { useEffect, useState } from "react"
import { staleKey, type StaleCheckState } from "@/lib/stale"

/** `staleKey`, looked at every minute: a value can turn stale between two checks. */
export function useStaleKey(states: Record<string, StaleCheckState | undefined>, enabled = true): string {
  const [key, setKey] = useState("")
  useEffect(() => {
    if (!enabled) return
    const update = () => setKey(staleKey(states, Date.now()))
    update()
    const timer = window.setInterval(update, 60_000)
    return () => window.clearInterval(timer)
  }, [states, enabled])
  return key
}
