import { ProviderCard } from "@/components/provider-card"
import { UsageHeatmap } from "@/components/usage-heatmap"
import { UsageProjects } from "@/components/usage-projects"
import { YearHeatmap } from "@/components/year-heatmap"
import { WeekDays } from "@/components/week-days"
import type { PluginDisplayState } from "@/lib/plugin-types"
import type { DisplayMode, ResetTimerDisplayMode, TimeFormatMode } from "@/lib/settings"

interface ProviderDetailPageProps {
  plugin: PluginDisplayState | null
  onRetry?: () => void
  displayMode: DisplayMode
  resetTimerDisplayMode: ResetTimerDisplayMode
  timeFormatMode?: TimeFormatMode
  onResetTimerDisplayModeToggle?: () => void
  onDisplayModeToggle?: () => void
}

export function ProviderDetailPage({
  plugin,
  onRetry,
  displayMode,
  resetTimerDisplayMode,
  timeFormatMode = "auto",
  onResetTimerDisplayModeToggle,
  onDisplayModeToggle,
}: ProviderDetailPageProps) {
  if (!plugin) {
    return (
      <div className="text-center text-muted-foreground py-8">
        Provider not found
      </div>
    )
  }

  const weekly = plugin.data?.lines.find(
    (line) => line.type === "progress" && line.label === plugin.meta.weeklyCandidate
  )

  return (
    <>
      <ProviderCard
        name={plugin.meta.name}
        pluginId={plugin.meta.id}
        statusPageUrl={plugin.meta.statusPageUrl}
        plan={plugin.data?.plan}
        links={plugin.meta.links}
        showSeparator={false}
        loading={plugin.loading}
        error={plugin.error}
        lines={plugin.data?.lines ?? []}
        skeletonLines={plugin.meta.lines}
        lastManualRefreshAt={plugin.lastManualRefreshAt}
        lastUpdatedAt={plugin.lastUpdatedAt}
        staleSince={plugin.data?.staleSince}
        onRetry={onRetry}
        scopeFilter="all"
        displayMode={displayMode}
        resetTimerDisplayMode={resetTimerDisplayMode}
        timeFormatMode={timeFormatMode}
        onResetTimerDisplayModeToggle={onResetTimerDisplayModeToggle}
        onDisplayModeToggle={onDisplayModeToggle}
      />
      <WeekDays pluginId={plugin.meta.id} weekly={weekly?.type === "progress" ? weekly : undefined} />
      <UsageHeatmap pluginId={plugin.meta.id} timeFormatMode={timeFormatMode} />
      <YearHeatmap pluginId={plugin.meta.id} />
      <UsageProjects pluginId={plugin.meta.id} weekly={weekly?.type === "progress" ? weekly : undefined} />
      <div className="pb-3" />
    </>
  )
}
