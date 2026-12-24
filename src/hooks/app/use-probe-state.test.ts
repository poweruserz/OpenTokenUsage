import { renderHook, act } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useProbeState } from "@/hooks/app/use-probe-state"

describe("useProbeState", () => {
  it("updates pluginStatesRef synchronously when marking plugins loading", () => {
    const { result } = renderHook(() => useProbeState({}))

    let loadingImmediatelyAfterSet: boolean | undefined
    act(() => {
      result.current.setLoadingForPlugins(["codex"])
      loadingImmediatelyAfterSet =
        result.current.pluginStatesRef.current.codex?.loading
    })

    expect(loadingImmediatelyAfterSet).toBe(true)
    expect(result.current.pluginStates.codex?.loading).toBe(true)
  })

  it("dates cached data by when it was fetched", () => {
    const { result } = renderHook(() => useProbeState({}))
    act(() => {
      result.current.handleProbeResult({
        providerId: "claude-wsl-1a2b3c4d",
        displayName: "Claude · WSL",
        lines: [],
        iconUrl: "",
        staleSince: 1_000,
      })
    })
    expect(result.current.pluginStates["claude-wsl-1a2b3c4d"]?.lastUpdatedAt).toBe(1_000)
  })

  it("tells a stopped WSL card's old answer from one a working plugin kept a few minutes", () => {
    const { result } = renderHook(() => useProbeState({}))
    const card = { providerId: "claude-wsl-1a2b3c4d", displayName: "Claude · WSL", lines: [], iconUrl: "" }
    const failing = () => result.current.pluginStates[card.providerId]?.failing
    act(() => result.current.handleProbeResult({ ...card, staleSince: Date.now() - 9 * 60_000 }))
    expect(failing()).toBe(false)
    act(() => result.current.handleProbeResult({ ...card, staleSince: Date.now() - 3 * 3_600_000 }))
    expect(failing()).toBe(true)
  })

  it("remembers through a retry that checks were failing, until one works", () => {
    const { result } = renderHook(() => useProbeState({}))
    const output = (text?: string) => ({
      providerId: "codex",
      displayName: "Codex",
      iconUrl: "",
      lines: text ? [{ type: "badge" as const, label: "Error", text }] : [],
    })
    act(() => result.current.handleProbeResult(output("Offline")))
    // Twice: a check started again before it answered.
    act(() => result.current.setLoadingForPlugins(["codex"]))
    act(() => result.current.setLoadingForPlugins(["codex"]))
    expect(result.current.pluginStates.codex).toMatchObject({ error: null, failing: true })
    act(() => result.current.handleProbeResult(output()))
    act(() => result.current.setLoadingForPlugins(["codex"]))
    expect(result.current.pluginStates.codex?.failing).toBeUndefined()
  })
})
