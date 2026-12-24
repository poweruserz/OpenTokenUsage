import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"
import { FindTools } from "@/components/find-tools"
import { useDetectionStore } from "@/hooks/app/use-provider-detection"
import type { PluginMeta } from "@/lib/plugin-types"
import { OverviewPage } from "@/pages/overview"
import { useAppPluginStore } from "@/stores/app-plugin-store"

beforeEach(() => {
  useDetectionStore.setState({ running: false, found: null, failed: false, start: null })
  useAppPluginStore.getState().resetState()
})

it("searches on a click and names what it turned on", async () => {
  const start = vi.fn()
  useDetectionStore.setState({ start })
  useAppPluginStore.getState().setPluginsMeta([{ id: "codex", name: "Codex" } as PluginMeta])
  const { rerender } = render(<FindTools />)
  await userEvent.click(screen.getByRole("button", { name: "Find my tools" }))
  expect(start).toHaveBeenCalledTimes(1)

  useDetectionStore.setState({ running: true })
  rerender(<FindTools />)
  expect(screen.getByRole("button")).toBeDisabled()
  expect(screen.getByRole("status")).toHaveTextContent("Looking for your AI tools…")

  useDetectionStore.setState({ running: false, found: ["codex"] })
  rerender(<FindTools />)
  expect(screen.getByRole("status")).toHaveTextContent("Turned on: Codex")

  useDetectionStore.setState({ found: [] })
  rerender(<FindTools />)
  expect(screen.getByRole("status")).toHaveTextContent("Nothing new found.")

  useDetectionStore.setState({ found: null, failed: true })
  rerender(<FindTools />)
  expect(screen.getByRole("status")).toHaveTextContent("Failed to start probe")
})

it("says on the first start that it is searching, not that there are no providers", () => {
  useDetectionStore.setState({ running: true })
  useAppPluginStore.getState().setPluginSettings({ order: ["codex"], disabled: ["codex"] })
  const overview = <OverviewPage plugins={[]} displayMode="used" resetTimerDisplayMode="relative" />
  const { rerender } = render(overview)
  expect(screen.getByText("Looking for your AI tools…")).toBeInTheDocument()
  expect(screen.queryByText("No providers enabled")).toBeNull()

  useDetectionStore.setState({ running: false, found: [], start: vi.fn() })
  rerender(<OverviewPage plugins={[]} displayMode="used" resetTimerDisplayMode="relative" />)
  expect(screen.getByText("No providers enabled")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Find my tools" })).toBeEnabled()
})
