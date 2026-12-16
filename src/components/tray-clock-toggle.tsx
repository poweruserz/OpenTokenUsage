import { useEffect, useRef, useState } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Checkbox } from "@/components/ui/checkbox"
import { t } from "@/lib/i18n"

export function TrayClockToggle() {
  const [visible, setVisible] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const revision = useRef(0)
  const writing = useRef(false)

  useEffect(() => {
    const refresh = async () => {
      if (writing.current) return
      const request = ++revision.current
      try {
        const value = await invoke<boolean>("tray_clock_visibility", { visible: null })
        if (request !== revision.current) return
        setVisible(value)
        setFailed(false)
      } catch (error) {
        if (request !== revision.current) return
        console.error("Could not read tray icon visibility:", error)
        setVisible(null)
        setFailed(true)
      }
    }
    void refresh()
    window.addEventListener("focus", refresh)
    return () => {
      window.removeEventListener("focus", refresh)
      revision.current++
    }
  }, [])

  const change = async (next: boolean) => {
    // A pending focus read must not overwrite the user's newer choice.
    revision.current++
    writing.current = true
    setSaving(true)
    setFailed(false)
    try {
      setVisible(await invoke<boolean>("tray_clock_visibility", { visible: next }))
    } catch (error) {
      console.error("Could not move tray icon:", error)
      setFailed(true)
    } finally {
      writing.current = false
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
