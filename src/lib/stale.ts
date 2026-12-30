import { t } from "@/lib/i18n"
import type { PluginOutput } from "@/lib/plugin-types"

/** Failed checks leave a value alone this long: one lost connection is no news. */
export const STALE_AFTER_MS = 30 * 60_000
/**
 * An answer older than this when it arrives is a stopped WSL card's last one, or Claude's while a rate limit is
 * waited out or its login waits for Claude Code to renew it, and fades after `STALE_AFTER_MS`. A working plugin
 * that reads its endpoint seldom keeps one for 10 minutes (`MIN_READ_GAP_MS` in Claude's and Muse's plugin.js);
 * Claude's quiet status line stops at 30.
 */
export const KEPT_ANSWER_MAX_MS = 15 * 60_000
/** A limit that has reset waits this long for the next check before its old value counts as stale. */
const RESET_GRACE_MS = 5 * 60_000

/** How strongly the strip, widgets and tray draw a stale value. */
export const STALE_OPACITY = 0.45

export type StaleCheckState = {
  data: PluginOutput | null
  error?: string | null
  failing?: boolean
  lastUpdatedAt?: number | null
}

/**
 * When a shown value is too old to pass for current: the time of its last good check, else undefined.
 * Old means its checks have been failing for a while, or its limit has reset since.
 */
export function staleSince(state: StaleCheckState | undefined, resetsAt: string | null | undefined, nowMs: number): number | undefined {
  const at = state?.lastUpdatedAt ?? state?.data?.staleSince
  if (!state?.data || at == null) return undefined
  const failing = Boolean(state.error || state.failing) && nowMs - at > STALE_AFTER_MS
  const resetAt = resetsAt ? Date.parse(resetsAt) : Number.NaN
  // Only a reset since the last check: a provider may itself report one that has passed.
  const reset = resetAt > at && nowMs - resetAt > RESET_GRACE_MS
  return failing || reset ? at : undefined
}

/** `staleSince` for a whole provider: whether any of its values is old. */
export function anyStaleSince(state: StaleCheckState | undefined, nowMs: number): number | undefined {
  const resets = state?.data?.lines.map((line) => (line.type === "progress" ? line.resetsAt : null)) ?? []
  return [null, ...resets].map((resetsAt) => staleSince(state, resetsAt, nowMs)).find((at) => at !== undefined)
}

/** Changes when a value turns stale, or its written age does: the drawings outside the panel follow it. */
export function staleKey(states: Record<string, StaleCheckState | undefined>, nowMs: number): string {
  return Object.entries(states)
    .flatMap(([id, state]) => {
      const resets = state?.data?.lines.map((line) => (line.type === "progress" ? line.resetsAt : null)) ?? []
      return [null, ...resets].flatMap((resetsAt, i) => {
        const at = staleSince(state, resetsAt, nowMs)
        return at === undefined ? [] : [`${id}:${i}:${formatRelativeTime(nowMs - at)}`]
      })
    })
    .join("|")
}

export function formatRelativeTime(diffMs: number): string {
  const seconds = Math.floor(Math.max(0, diffMs) / 1000)
  if (seconds < 60) return t("card.justNow")
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t("card.minutesAgo", { n: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t("card.hoursAgo", { n: hours })
  return t("card.daysAgo", { n: Math.floor(hours / 24) })
}
