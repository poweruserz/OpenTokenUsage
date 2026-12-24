import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useDetectionStore } from "@/hooks/app/use-provider-detection"
import { t } from "@/lib/i18n"
import { translatePluginError } from "@/lib/plugin-errors"
import { useAppPluginStore } from "@/stores/app-plugin-store"

/** Looks for the user's AI tools among the providers that are off, and says what it turned on. */
export function FindTools() {
  const { running, found, failed, start } = useDetectionStore()
  const pluginsMeta = useAppPluginStore((state) => state.pluginsMeta)
  const disabled = useAppPluginStore((state) => state.pluginSettings?.disabled)
  // Not one turned off again since.
  const names = found?.filter((id) => !disabled?.includes(id)).map((id) => pluginsMeta.find((meta) => meta.id === id)?.name ?? id).join(", ")
  return (
    <div className="space-y-1.5 text-xs text-muted-foreground">
      <Button variant="outline" size="xs" disabled={running || !start} onClick={() => start?.()}>
        <Search className="size-3" />
        {t("tools.find")}
      </Button>
      <p role="status">
        {running
          ? t("tools.searching")
          : failed
            ? translatePluginError("Failed to start probe")
            : names
              ? t("tools.found", { names })
              : found?.length === 0 && t("tools.noneFound")}
      </p>
    </div>
  )
}
