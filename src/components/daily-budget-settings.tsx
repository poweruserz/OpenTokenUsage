import { useState } from "react"
import { normalizeDailyShares, WEEKDAYS } from "@/lib/daily-budget"
import { t, useLocaleStore } from "@/lib/i18n"

export function DailyBudgetSettings({ shares, onChange }: {
  shares: number[] | null
  onChange: (shares: number[] | null) => void
}) {
  const locale = useLocaleStore((state) => state.locale)
  const [mode, setMode] = useState(() => !shares ? "all"
    : shares.every((n, i) => n === WEEKDAYS[i]) ? "weekdays" : "custom")
  const [draft, setDraft] = useState(() => (shares ?? [15, 15, 14, 14, 14, 14, 14]).map(String))
  const total = draft.reduce((sum, n) => sum + Number(n), 0)
  const valid = (values: string[]) => values.includes("") ? null : normalizeDailyShares(values.map(Number))
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" })

  return (
    <div className="my-3 space-y-2 text-xs">
      <label className="flex items-center justify-between gap-2">
        {t("settings.strip.dailyBudget")}
        <select className="fluent-control h-7 py-0" value={mode} onChange={(event) => {
          const next = event.target.value
          setMode(next)
          if (next === "custom") {
            const saved = valid(draft)
            if (saved) onChange(saved)
          } else {
            onChange(next === "weekdays" ? WEEKDAYS : null)
          }
        }}>
          <option value="all">{t("settings.strip.everyDay")}</option>
          <option value="weekdays">{t("settings.strip.weekdays")}</option>
          <option value="custom">{t("settings.strip.customDays")}</option>
        </select>
      </label>
      {mode === "custom" && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {draft.map((value, i) => (
              <label key={i} className="flex flex-col gap-1">
                {weekday.format(new Date(2024, 0, 1 + i))} %
                <input className="fluent-control h-7 w-full min-w-0 px-1" type="number"
                  min={0} max={100} step={1} value={value} onChange={(event) => {
                    const values = [...draft]
                    values[i] = event.target.value
                    setDraft(values)
                    const saved = valid(values)
                    if (saved) onChange(saved)
                  }} />
              </label>
            ))}
            <output className="self-end pb-1 text-center">{total}%</output>
          </div>
          {!valid(draft) && <p role="alert">{t("settings.strip.invalidShares")}</p>}
        </>
      )}
    </div>
  )
}
