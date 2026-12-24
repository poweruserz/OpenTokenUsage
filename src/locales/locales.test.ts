import { describe, expect, it, vi } from "vitest"
import { LANGUAGES, matchLanguage, resolveLanguage, t, tLabel, useLocaleStore } from "@/lib/i18n"
import { en, type MessageKey } from "@/locales/en"

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe("locales", () => {
  // TypeScript already forces every key to exist; a dropped/renamed {placeholder} would silently
  // show the raw "{time}" text, so check those at runtime.
  for (const language of LANGUAGES) {
    it(`${language.code} keeps every placeholder`, async () => {
      const { messages } = await language.load()
      for (const key of Object.keys(en) as MessageKey[]) {
        expect(placeholders(messages[key]), `${language.code} ${key}`).toEqual(placeholders(en[key]))
      }
    })
  }

  it("maps Windows display languages to a supported locale", () => {
    expect(matchLanguage("tr")).toBe("tr-TR")
    expect(matchLanguage("es-MX")).toBe("es-419")
    expect(matchLanguage("es")).toBe("es-ES")
    expect(matchLanguage("zh-TW")).toBe("zh-CN")
    expect(matchLanguage("pt-PT")).toBe("pt-BR")
    expect(resolveLanguage("system", ["nl-NL", "de-AT"])).toBe("de-DE")
    expect(resolveLanguage("system", ["nl-NL"])).toBe("en-US")
    expect(resolveLanguage("ja-JP", ["tr-TR"])).toBe("ja-JP")
  })

  it("ignores a pending import when a newer language was chosen", async () => {
    const { setPreference } = useLocaleStore.getState()
    const pending = setPreference("de-DE")
    const latest = setPreference("en-US")
    expect(await latest).toBe("applied")
    expect(await pending).toBe("superseded")
    expect(document.documentElement.lang).toBe("en-US")
    expect(t("tray.quit")).toBe(en["tray.quit"])
  })

  it("ignores a failed import when a newer language was chosen", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(LANGUAGES.find((l) => l.code === "de-DE")!, "load").mockRejectedValueOnce(new Error("missing file"))
    const { setPreference } = useLocaleStore.getState()
    const pending = setPreference("de-DE")
    const latest = setPreference("en-US")
    expect(await pending).toBe("superseded")
    expect(await latest).toBe("applied")
  })

  it("keeps the previous language when a translation file fails to load", async () => {
    const { setPreference } = useLocaleStore.getState()
    const error = new Error("Missing language file")
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(LANGUAGES.find((l) => l.code === "de-DE")!, "load").mockRejectedValueOnce(error)
    await setPreference("fr-FR")
    try {
      const previous = useLocaleStore.getState()
      expect(await setPreference("de-DE")).toBe("failed")
      expect(log).toHaveBeenCalledWith(expect.stringContaining("de-DE"), error)
      expect(useLocaleStore.getState()).toBe(previous)
      expect(document.documentElement.lang).toBe("fr-FR")
    } finally {
      await setPreference("en-US")
    }
  })

  it("interpolates variables", () => {
    expect(t("reset.in", { time: "2h 5m" })).toBe("Resets in 2h 5m")
  })

  it("translates a numbered plugin label by its kind and keeps the number", async () => {
    await useLocaleStore.getState().setPreference("tr-TR")
    try {
      expect(tLabel("Balance")).toBe(t("label.Balance"))
      expect(tLabel("Balance 2")).toBe(`${t("label.Balance")} 2`)
      expect(tLabel("Balance 2")).not.toBe("Balance 2")
      expect(tLabel("Unknown 2")).toBe("Unknown 2")
      expect(tLabel("claude-opus-5-5")).toBe("claude-opus-5-5")
    } finally {
      await useLocaleStore.getState().setPreference("en-US")
    }
  })
})
