import { useEffect, useState } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Checkbox } from "@/components/ui/checkbox"
import { t } from "@/lib/i18n"

export function TrayClockToggle() {
  const [visible, setVisible] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    invoke<boolean>("tray_clock_visibility", { visible: null })
      .then((value) => { if (active) setVisible(value) })
      .catch((error) => {
        console.error("Could not read tray icon visibility:", error)
        if (active) setFailed(true)
      })
    return () => { active = false }
  }, [])

  const change = async (next: boolean) => {
    setSaving(true)
    setFailed(false)
    try {
      setVisible(await invoke<boolean>("tray_clock_visibility", { visible: next }))
    } catch (error) {
      console.error("Could not move tray icon:", error)
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <label className="mt-3 flex items-start gap-2 text-[13px] select-none">
      <Checkbox className="mt-0.5" checked={visible === true} disabled={visible === null || saving}
        onCheckedChange={(next) => void change(next === true)} />
      <span>
        {t("settings.tray.clock")}
        <span className="block text-xs text-muted-foreground">
          {failed ? t("settings.tray.clockError") : t("settings.tray.clockHint")}
        </span>
      </span>
    </label>
  )
}
