import { formatRelativeTime } from "@/lib/stale"
import { resetCount, ResetCreditRows, ResetCredits } from "@/components/reset-credits"
import { ClaudeSessions, hasLiveSessions } from "@/components/claude-sessions"
import { DetailSection } from "@/components/detail-section"
import { detailLines } from "@/lib/detail-sections"
import { Fragment, useMemo, useState } from "react"
import { AlertCircle, Clock, ExternalLink, Hourglass, Info, RefreshCw, SlidersHorizontal } from "lucide-react"
import { LineLayoutEditor } from "@/components/line-layout-editor"
import { applyLineLayout } from "@/lib/line-layout"
import { openUrl } from "@tauri-apps/plugin-opener"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { SkeletonLines } from "@/components/skeleton-lines"
import { UsageSparkline } from "@/components/usage-sparkline"
import { PluginError, PluginErrorAction } from "@/components/plugin-error"
import { ProviderStatusBadge } from "@/components/provider-status-badge"
import { ShareCardButton } from "@/components/share-card-button"
import { useNowTicker } from "@/hooks/use-now-ticker"
import { useUnseenUsage } from "@/hooks/use-unseen-usage"
import { alertLevelsFor, REFRESH_COOLDOWN_MS, type DisplayMode, type ResetTimerDisplayMode, type TimeFormatMode } from "@/lib/settings"
import { useAppPreferencesStore } from "@/stores/app-preferences-store"
import type { ManifestLine, MetricLine, PluginLink } from "@/lib/plugin-types"
import { groupLinesByType } from "@/lib/group-lines-by-type"
import { clamp01, formatCountNumber } from "@/lib/utils"
import { convertUsdText, formatMoney } from "@/lib/currency"
import { getDisplayedUsage } from "@/lib/usage-display"
import { calculateDeficit, calculatePaceStatus, paceElapsedFraction, type PaceStatus } from "@/lib/pace-status"
import { buildPaceDetailText, formatDeficitText, formatRunsOutText, getPaceStatusText } from "@/lib/pace-tooltip"
import { formatResetAbsoluteLabel, formatResetRelativeLabel, formatResetTooltipText } from "@/lib/reset-tooltip"
import { getLocale, t, tLabel } from "@/lib/i18n"
import { isActionNeededError, matchPluginError, translatePluginError } from "@/lib/plugin-errors"

/** Kept usage younger than this (a restart soon after a read) passes for current. */
const SAY_AGE_AFTER_MS = 5 * 60_000

// A provider's rate limit is a wait, not a fault: over the last good bars it reads as a quiet note.
const isRateLimitWait = (error: string) => /^rateLimited/.test(matchPluginError(error)?.key ?? "")

interface ProviderCardProps {
  name: string
  /** Plugin id; with `statusPageUrl` enables the vendor status badge. */
  pluginId?: string
  statusPageUrl?: string | null
  plan?: string
  links?: PluginLink[]
  showSeparator?: boolean
  loading?: boolean
  error?: string | null
  lines?: MetricLine[]
  skeletonLines?: ManifestLine[]
  lastManualRefreshAt?: number | null
  lastUpdatedAt?: number | null
  /** When kept usage was read (`PluginOutput.staleSince`): past `SAY_AGE_AFTER_MS` the card says so. */
  staleSince?: number
  onRetry?: () => void
  scopeFilter?: "overview" | "all"
  displayMode: DisplayMode
  resetTimerDisplayMode?: ResetTimerDisplayMode
  timeFormatMode?: TimeFormatMode
  onResetTimerDisplayModeToggle?: () => void
  /** A click on a bar's value flips used ⇄ left. */
  onDisplayModeToggle?: () => void
}

const PACE_VISUALS: Record<PaceStatus, { dotClass: string }> = {
  ahead: { dotClass: "bg-green-500" },
  "on-track": { dotClass: "bg-yellow-500" },
  behind: { dotClass: "bg-red-500" },
}

/** Colored dot indicator showing pace status */
function PaceIndicator({
  status,
  detailText,
  isLimitReached,
}: {
  status: PaceStatus
  detailText?: string | null
  isLimitReached?: boolean
}) {
  const colorClass = PACE_VISUALS[status].dotClass

  const statusText = getPaceStatusText(status)

  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <span
            {...props}
            className={`inline-block w-2 h-2 rounded-full ${colorClass}`}
            aria-label={isLimitReached ? t("card.limitReached") : statusText}
          />
        )}
      />
      <TooltipContent side="top" className="text-xs text-center">
        {isLimitReached ? (
          t("card.limitReached")
        ) : (
          <>
            <div>{statusText}</div>
            {detailText && <div className="text-[10px] opacity-60">{detailText}</div>}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

const NO_LEVELS: number[] = []

export function ProviderCard({
  name,
  pluginId,
  statusPageUrl,
  plan,
  links = [],
  showSeparator = true,
  loading = false,
  error = null,
  lines = [],
  skeletonLines = [],
  lastManualRefreshAt,
  lastUpdatedAt,
  staleSince,
  onRetry,
  scopeFilter = "all",
  displayMode,
  resetTimerDisplayMode = "relative",
  timeFormatMode = "auto",
  onResetTimerDisplayModeToggle,
  onDisplayModeToggle,
}: ProviderCardProps) {
  const cooldownRemainingMs = useMemo(() => {
    if (!lastManualRefreshAt) return 0
    const remaining = REFRESH_COOLDOWN_MS - (Date.now() - lastManualRefreshAt)
    return remaining > 0 ? remaining : 0
  }, [lastManualRefreshAt])

  // Filter lines based on scope - match by label since runtime lines can differ from manifest
  const overviewLabels = new Set(
    skeletonLines
      .filter(line => line.scope === "overview")
      .map(line => line.label)
  )
  const filteredSkeletonLines = scopeFilter === "all"
    ? skeletonLines
    : skeletonLines.filter(line => line.scope === "overview")
  const overviewLines = scopeFilter === "all" ? lines : lines.filter((line) => overviewLabels.has(line.label))
  // The overview card follows its Customize layout; the detail page shows every line.
  const lineLayout = useAppPreferencesStore((state) => (pluginId ? state.lineLayouts[pluginId] : undefined))
  const filteredLines = scopeFilter === "all" ? overviewLines : applyLineLayout(overviewLines, lineLayout)
  const [customizing, setCustomizing] = useState(false)
  const canCustomize = scopeFilter === "overview" && pluginId !== undefined && overviewLines.length > 0

  // The usage levels that notify for this provider, marked on its bars.
  const usageAlerts = useAppPreferencesStore((state) => state.usageAlerts)
  const alertSettings = useAppPreferencesStore((state) => state.alertSettings)
  const alertLevels = usageAlerts && pluginId ? alertLevelsFor(alertSettings, pluginId) : NO_LEVELS

  const hasResetCountdown = filteredLines.some(
    (line) => (line.type === "progress" && Boolean(line.resetsAt)) || (line.type === "text" && Boolean(line.resetCredits?.length))
  )

  // "has ever loaded" — true if either we have a prior success timestamp,
  // or the parent is passing lines directly (tests + legacy state paths).
  const hasStaleData = lastUpdatedAt != null || filteredLines.length > 0
  const isRefreshingWithData = loading && hasStaleData

  // The error beside old data says how old it is.
  const showsAge = Boolean(error) && lastUpdatedAt != null
  const tickerIntervalMs = cooldownRemainingMs > 0 ? 1000 : 30_000

  const now = useNowTicker({
    enabled: cooldownRemainingMs > 0 || hasResetCountdown || showsAge || staleSince != null,
    intervalMs: tickerIntervalMs,
    stopAfterMs: cooldownRemainingMs > 0 && !hasResetCountdown && !showsAge && staleSince == null ? cooldownRemainingMs : null,
  })

  const inCooldown = lastManualRefreshAt
    ? now - lastManualRefreshAt < REFRESH_COOLDOWN_MS
    : false

  const visibleLinks = useMemo(
    () =>
      links
        .map((link) => ({
          label: link.label.trim(),
          url: link.url.trim(),
        }))
        .filter(
          (link) =>
            link.label.length > 0 &&
            link.url.length > 0 &&
            (link.url.startsWith("https://") || link.url.startsWith("http://"))
        ),
    [links]
  )

  // Format remaining cooldown time as "Xm Ys"
  const formatRemainingTime = () => {
    if (!lastManualRefreshAt) return ""
    const remainingMs = REFRESH_COOLDOWN_MS - (now - lastManualRefreshAt)
    if (remainingMs <= 0) return ""
    const totalSeconds = Math.ceil(remainingMs / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    const time = minutes > 0 ? t("duration.ms", { m: minutes, s: seconds }) : t("duration.s", { s: seconds })
    return t("card.availableIn", { time })
  }

  const usageUrl = links.find((link) => link.label === "Usage dashboard")?.url
  const renderLines = (lines: MetricLine[]) =>
    groupLinesByType(lines).map((group, gi) => {
      const rows = group.lines.map((line, li) => (
        <MetricLineRenderer
          usageUrl={usageUrl}
          key={`${line.label}-${gi}-${li}`}
          line={line}
          displayMode={displayMode}
          resetTimerDisplayMode={resetTimerDisplayMode}
          timeFormatMode={timeFormatMode}
          onResetTimerDisplayModeToggle={onResetTimerDisplayModeToggle}
          onDisplayModeToggle={onDisplayModeToggle}
          now={now}
          refreshing={isRefreshingWithData}
          pluginId={pluginId}
          alertLevels={alertLevels}
        />
      ))
      return group.kind === "text" ? (
        <div key={gi} className="space-y-1">
          {rows}
        </div>
      ) : (
        <Fragment key={gi}>{rows}</Fragment>
      )
    })
  // The detail page lays its lines out in sections that close; the overview keeps one run of lines.
  const sections = scopeFilter === "all" ? detailLines(filteredLines) : null

  return (
    <div className="group">
      {/* Sections bring their own space above: the detail page closes the gap under its last one. */}
      <div className={sections ? "pt-3" : "py-3"}>
        <div className="flex items-center justify-between mb-2">
          <div className="relative flex items-center">
            <h2 className="text-base font-semibold font-display" style={{ transform: "translateZ(0)" }}>{name}</h2>
            {onRetry && (
              loading ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="ml-1 pointer-events-none opacity-50"
                  style={{ transform: "translateZ(0)", backfaceVisibility: "hidden" }}
                  tabIndex={-1}
                >
                  <RefreshCw className="h-3 w-3 animate-spin" />
                </Button>
              ) : inCooldown ? (
                <Tooltip>
                  <TooltipTrigger
                    className="ml-1"
                    render={(props) => (
                      <span {...props} className={props.className}>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="pointer-events-none opacity-50"
                          style={{ transform: "translateZ(0)", backfaceVisibility: "hidden" }}
                          tabIndex={-1}
                        >
                          <Hourglass className="h-3 w-3" />
                        </Button>
                      </span>
                    )}
                  />
                  <TooltipContent side="top">
                    {formatRemainingTime()}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Tooltip>
                  <TooltipTrigger
                    className="ml-1"
                    render={(props) => (
                      <Button
                        {...props}
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t("card.retry")}
                        onClick={(e) => {
                          e.currentTarget.blur()
                          onRetry()
                        }}
                        className="opacity-0 hover:opacity-100 focus-visible:opacity-100"
                        style={{ transform: "translateZ(0)", backfaceVisibility: "hidden" }}
                      >
                        <RefreshCw className="h-3 w-3" />
                      </Button>
                    )}
                  />
                  {lastUpdatedAt != null && (
                    <TooltipContent side="top">
                      {t("card.updated", { time: formatRelativeTime(Date.now() - lastUpdatedAt) })}
                    </TooltipContent>
                  )}
                </Tooltip>
              )
            )}
            {pluginId && <ProviderStatusBadge pluginId={pluginId} statusPageUrl={statusPageUrl} />}
            {filteredLines.length > 0 && (
              <ShareCardButton name={name} plan={plan} lines={filteredLines} displayMode={displayMode} now={now} />
            )}
            {canCustomize && !customizing && (
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t("card.customize")}
                title={t("card.customize")}
                onClick={() => setCustomizing(true)}
                className="ml-0.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              >
                <SlidersHorizontal className="h-3 w-3" />
              </Button>
            )}
          </div>
          {plan && (
            <Badge
              variant="secondary"
              className="truncate min-w-0 max-w-[50%]"
              title={plan}
            >
              {plan}
            </Badge>
          )}
        </div>
        {visibleLinks.length > 0 && (
          <div className="mb-2 -mt-0.5 flex flex-wrap gap-1.5">
            {visibleLinks.map((link) => (
              <Button
                key={`${link.label}-${link.url}`}
                variant="outline"
                size="xs"
                className="h-6 max-w-full text-[11px]"
                onClick={() => {
                  openUrl(link.url).catch(console.error)
                }}
              >
                <span className="truncate">{tLabel(link.label)}</span>
                <ExternalLink className="size-3 opacity-70" />
              </Button>
            ))}
          </div>
        )}
        {error && !hasStaleData && <PluginError message={error} pluginId={pluginId} />}

        {error && hasStaleData && (
          <div className="mb-2">
          <Tooltip>
            <TooltipTrigger
              render={(props) => (
                <div
                  {...props}
                  className={`flex items-center gap-1.5 text-xs ${isRateLimitWait(error) || isActionNeededError(error) ? "text-muted-foreground" : "text-destructive"}`}
                >
                  {isRateLimitWait(error)
                    ? <Clock className="h-3 w-3 flex-shrink-0" />
                    : isActionNeededError(error)
                      ? <Info className="h-3 w-3 flex-shrink-0" />
                      : <AlertCircle className="h-3 w-3 flex-shrink-0" />}
                  <span className="truncate">{translatePluginError(error)}</span>
                  {lastUpdatedAt != null && (
                    <span className="ml-auto shrink-0 text-muted-foreground">
                      {t("card.updated", { time: formatRelativeTime(Date.now() - lastUpdatedAt) })}
                    </span>
                  )}
                </div>
              )}
            />
            <TooltipContent side="top" className="max-w-xs break-words text-xs">
              {translatePluginError(error)}
            </TooltipContent>
          </Tooltip>
          <PluginErrorAction message={error} pluginId={pluginId} />
          </div>
        )}

        {!error && staleSince != null && Date.now() - staleSince >= SAY_AGE_AFTER_MS && (
          <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3 flex-shrink-0" />
            {t("card.updated", { time: formatRelativeTime(Date.now() - staleSince) })}
          </div>
        )}

        {loading && !hasStaleData && !error && (
          <SkeletonLines lines={filteredSkeletonLines} />
        )}

        {hasStaleData &&
          (sections ? (
            <>
              {sections.top.length > 0 && <div className="space-y-4">{renderLines(sections.top)}</div>}
              {sections.resets.map(
                (line) =>
                  line.type === "text" &&
                  line.resetCredits && (
                    <DetailSection
                      key={line.label}
                      id="resets"
                      title={tLabel(line.label)}
                      aside={t("banked.available", { count: resetCount(line.resetCredits, now) })}
                      empty={resetCount(line.resetCredits, now) === 0}
                    >
                      <ResetCreditRows credits={line.resetCredits} now={now} usageUrl={usageUrl} />
                    </DetailSection>
                  )
              )}
              {sections.cost.length > 0 && (
                <DetailSection id="cost" title={t("detail.cost")}>
                  <div className="space-y-4">{renderLines(sections.cost)}</div>
                </DetailSection>
              )}
              {sections.models.length > 0 && (
                <DetailSection id="models" title={t("detail.models")}>
                  <div className="space-y-4">{renderLines(sections.models)}</div>
                </DetailSection>
              )}
            </>
          ) : customizing && canCustomize ? (
            <LineLayoutEditor
              pluginId={pluginId}
              labels={overviewLines.map((line) => line.label)}
              onDone={() => setCustomizing(false)}
            />
          ) : (
            <div className="space-y-4">{renderLines(filteredLines)}</div>
          ))}

        {pluginId && hasLiveSessions(pluginId) && <ClaudeSessions pluginId={pluginId} section={sections !== null} />}
      </div>
      {showSeparator && <Separator />}
    </div>
  )
}

function MetricLineRenderer({
  line,
  usageUrl,
  displayMode,
  resetTimerDisplayMode,
  timeFormatMode,
  onResetTimerDisplayModeToggle,
  onDisplayModeToggle,
  now,
  refreshing,
  pluginId,
  alertLevels = NO_LEVELS,
}: {
  line: MetricLine
  usageUrl?: string
  displayMode: DisplayMode
  resetTimerDisplayMode: ResetTimerDisplayMode
  timeFormatMode: TimeFormatMode
  onResetTimerDisplayModeToggle?: () => void
  onDisplayModeToggle?: () => void
  now: number
  refreshing?: boolean
  pluginId?: string
  /** Usage levels (percent used) that notify; marked on the bar. */
  alertLevels?: readonly number[]
}) {
  const paceWorkdays = useAppPreferencesStore((state) => state.paceWorkdays)
  // Costs arrive in US dollars; shown in the chosen currency (`currency.ts`).
  const currency = useAppPreferencesStore((state) => state.currency)
  const money = (usd: number) => formatMoney(usd, currency, getLocale())
  const moneyText = (text: string) => convertUsdText(text, currency, getLocale())
  const isProgress = line.type === "progress"
  const unseen = useUnseenUsage(
    isProgress && pluginId ? `${pluginId}|${line.label}` : null,
    isProgress ? getDisplayedUsage(line.used, line.limit, "used").fraction * 100 : 0
  )

  if (line.type === "text" && line.resetCredits) {
    return <ResetCredits label={line.label} credits={line.resetCredits} now={now} usageUrl={usageUrl} />
  }
  if (line.type === "text") {
    return (
      <div>
        <div className="flex justify-between items-center h-[18px] gap-2">
          <span className="text-xs text-muted-foreground min-w-0 truncate" title={line.label}>
            {tLabel(line.label)}
          </span>
          <span
            className="text-xs text-muted-foreground truncate flex-shrink-0 max-w-[45%] text-right"
            style={line.color ? { color: line.color } : undefined}
            title={moneyText(line.value)}
          >
            {moneyText(line.value)}
          </span>
        </div>
        {line.subtitle && (
          <div className="text-[10px] text-muted-foreground text-right -mt-0.5">{moneyText(line.subtitle)}</div>
        )}
      </div>
    )
  }

  if (line.type === "badge") {
    return (
      <div>
        <div className="flex justify-between items-center h-[22px]">
          <span className="text-sm text-muted-foreground flex-shrink-0">{tLabel(line.label)}</span>
          <Badge
            variant="outline"
            className="truncate min-w-0 max-w-[60%]"
            style={
              line.color
                ? { color: line.color, borderColor: line.color }
                : undefined
            }
            title={moneyText(line.text)}
          >
            {moneyText(line.text)}
          </Badge>
        </div>
        {line.subtitle && (
          <div className="text-xs text-muted-foreground text-right -mt-0.5">{moneyText(line.subtitle)}</div>
        )}
      </div>
    )
  }

  if (line.type === "barChart") {
    return (
      <UsageSparkline label={tLabel(line.label)} points={line.points} note={line.note} color={line.color} />
    )
  }

  if (line.type === "progress") {
    const resetsAtMs = line.resetsAt ? Date.parse(line.resetsAt) : Number.NaN
    const periodDurationMs = line.periodDurationMs
    const hasPaceContext = Number.isFinite(resetsAtMs) && Number.isFinite(periodDurationMs)
    const hasTimeMarkerContext = hasPaceContext && periodDurationMs! > 0
    const { amount: shownAmount, fraction: shownFraction } = getDisplayedUsage(line.used, line.limit, displayMode)
    const percent = Math.round(shownFraction * 10000) / 100
    const shownUnseen = unseen && displayMode === "left" ? { ...unseen, from: 100 - unseen.from } : unseen
    const alertTicks = displayMode === "left" ? alertLevels.map((level) => 100 - level) : alertLevels
    const amountText =
      line.format.kind === "percent"
        ? `${Math.round(shownAmount)}%`
        : line.format.kind === "dollars"
          ? money(shownAmount)
          : `${formatCountNumber(shownAmount)} ${line.format.suffix}`
    const primaryText = displayMode === "left" ? t("card.valueLeft", { value: amountText }) : amountText

    const resetLabel = line.resetsAt
      ? resetTimerDisplayMode === "absolute"
        ? formatResetAbsoluteLabel(now, line.resetsAt, timeFormatMode)
        : formatResetRelativeLabel(now, line.resetsAt)
      : null
    const resetTooltipText = line.resetsAt
      ? formatResetTooltipText({
          nowMs: now,
          resetsAtIso: line.resetsAt,
          visibleMode: resetTimerDisplayMode,
          timeFormatMode,
        })
      : null

    const secondaryText =
      resetLabel ??
      (line.format.kind === "percent"
        ? t("card.percentCap", { value: line.limit })
        : line.format.kind === "dollars"
          ? t("card.amountLimit", { value: money(line.limit) })
          : `${formatCountNumber(line.limit)} ${line.format.suffix}`)

    // Calculate pace status if we have reset time and period duration
    const paceResult = hasPaceContext
      ? calculatePaceStatus(line.used, line.limit, resetsAtMs, periodDurationMs!, now, paceWorkdays)
      : null
    const paceStatus = paceResult?.status ?? null
    const elapsedPercent = hasTimeMarkerContext
      ? clamp01(paceElapsedFraction(resetsAtMs, periodDurationMs!, now, paceWorkdays)) * 100
      : 0
    const paceMarkerValue = hasTimeMarkerContext && paceStatus && paceStatus !== "on-track"
      ? (displayMode === "used" ? elapsedPercent : 100 - elapsedPercent)
      : undefined
    const isLimitReached = line.used >= line.limit
    const paceDetailText =
      hasPaceContext && !isLimitReached
        ? buildPaceDetailText({
            paceResult,
            used: line.used,
            limit: line.limit,
            periodDurationMs: periodDurationMs!,
            resetsAtMs,
            nowMs: now,
            displayMode,
            workdays: paceWorkdays,
          })
        : null

    const deficit = hasPaceContext && !isLimitReached
      ? calculateDeficit(line.used, line.limit, resetsAtMs, periodDurationMs!, now, paceWorkdays)
      : null
    const deficitText = deficit !== null
      ? formatDeficitText(deficit, line.format, displayMode, money)
      : null
    const runsOutText = hasPaceContext && !isLimitReached
      ? formatRunsOutText({
          paceResult,
          used: line.used,
          limit: line.limit,
          periodDurationMs: periodDurationMs!,
          resetsAtMs,
          nowMs: now,
          workdays: paceWorkdays,
        })
      : null

    return (
      <div>
        <div className="text-[13px] font-medium mb-1.5 flex items-center gap-1.5">
          {tLabel(line.label)}
          {paceStatus && (
            <PaceIndicator status={paceStatus} detailText={paceDetailText} isLimitReached={isLimitReached} />
          )}
        </div>
        {paceMarkerValue !== undefined ? (
          // The thin marker is too small to hover, so the whole bar explains it.
          <Tooltip>
            <TooltipTrigger
              render={(props) => (
                <div {...props}>
                  <Progress
                    value={percent}
                    indicatorColor={line.color}
                    markerValue={paceMarkerValue}
                    ticks={alertTicks}
                    unseen={shownUnseen}
                    refreshing={refreshing}
                  />
                </div>
              )}
            />
            <TooltipContent side="top" className="max-w-[240px] text-xs text-center">
              {t("pace.markerHint", { percent: Math.round(elapsedPercent) })}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Progress
            value={percent}
            indicatorColor={line.color}
            markerValue={paceMarkerValue}
            ticks={alertTicks}
            unseen={shownUnseen}
            refreshing={refreshing}
          />
        )}
        <div className="flex justify-between items-center mt-1.5">
          {onDisplayModeToggle ? (
            <button
              type="button"
              onClick={onDisplayModeToggle}
              title={t(displayMode === "left" ? "card.showUsed" : "card.showLeft")}
              className="text-xs text-muted-foreground tabular-nums hover:text-foreground transition-colors"
            >
              {primaryText}
            </button>
          ) : (
            <span className="text-xs text-muted-foreground tabular-nums">{primaryText}</span>
          )}
          {secondaryText && (
            resetTooltipText ? (
              <Tooltip>
                <TooltipTrigger
                  render={(props) =>
                    resetLabel && onResetTimerDisplayModeToggle ? (
                      <button
                        {...props}
                        type="button"
                        onClick={onResetTimerDisplayModeToggle}
                        className="text-xs text-muted-foreground tabular-nums hover:text-foreground transition-colors"
                      >
                        {secondaryText}
                      </button>
                    ) : (
                      <span {...props} className="text-xs text-muted-foreground tabular-nums">
                        {secondaryText}
                      </span>
                    )
                  }
                />
                <TooltipContent side="top">{resetTooltipText}</TooltipContent>
              </Tooltip>
            ) : resetLabel && onResetTimerDisplayModeToggle ? (
              <button
                type="button"
                onClick={onResetTimerDisplayModeToggle}
                className="text-xs text-muted-foreground tabular-nums hover:text-foreground transition-colors"
              >
                {secondaryText}
              </button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {secondaryText}
              </span>
            )
          )}
        </div>
        {(deficitText || runsOutText) && (
          <div className="flex justify-between items-center mt-0.5">
            {deficitText && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {deficitText}
              </span>
            )}
            {runsOutText && (
              <span className="text-xs text-muted-foreground tabular-nums ml-auto">
                {runsOutText}
              </span>
            )}
          </div>
        )}
      </div>
    )
  }

  return null
}
