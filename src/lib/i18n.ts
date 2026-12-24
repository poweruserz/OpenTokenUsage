import { create } from "zustand"
import { en, type Messages, type MessageKey } from "@/locales/en"
import enErrors, { type PluginErrorMessages } from "@/locales/plugin-errors/en-US"

type Catalog = { messages: Messages; pluginErrors: PluginErrorMessages }
const english: Catalog = { messages: en, pluginErrors: enErrors }

export type { MessageKey }

/** Picker order; `name` is the language's own name, `english` the subtitle. */
export const LANGUAGES = [
  { code: "en-US", name: "English (United States)", english: "English (United States)", load: async () => english },
  { code: "fr-FR", name: "Français (France)", english: "French (France)", load: () => import("@/locales/fr") },
  { code: "de-DE", name: "Deutsch (Deutschland)", english: "German (Germany)", load: () => import("@/locales/de") },
  { code: "it-IT", name: "Italiano (Italia)", english: "Italian (Italy)", load: () => import("@/locales/it") },
  { code: "ja-JP", name: "日本語 (日本)", english: "Japanese (Japan)", load: () => import("@/locales/ja") },
  { code: "ko-KR", name: "한국어 (대한민국)", english: "Korean (South Korea)", load: () => import("@/locales/ko") },
  { code: "pt-BR", name: "Português (Brasil)", english: "Portuguese (Brazil)", load: () => import("@/locales/pt-BR") },
  { code: "es-419", name: "Español (Latinoamérica)", english: "Spanish (Latin America)", load: () => import("@/locales/es-419") },
  { code: "es-ES", name: "Español (España)", english: "Spanish (Spain)", load: () => import("@/locales/es-ES") },
  { code: "tr-TR", name: "Türkçe (Türkiye)", english: "Turkish (Türkiye)", load: () => import("@/locales/tr") },
  { code: "zh-CN", name: "简体中文 (中国)", english: "Chinese (Simplified)", load: () => import("@/locales/zh-CN") },
] as const satisfies readonly { code: string; name: string; english: string; load: () => Promise<Catalog> }[]

export type LanguageCode = (typeof LANGUAGES)[number]["code"]
/** "system" follows the Windows display language. */
export type LanguagePreference = "system" | LanguageCode

/** Best match for a BCP 47 tag: exact, then regional rules, then same base language. */
export function matchLanguage(tag: string): LanguageCode | null {
  const exact = LANGUAGES.find((l) => l.code.toLowerCase() === tag.toLowerCase())
  if (exact) return exact.code
  const [base, region = ""] = tag.toLowerCase().split("-")
  if (base === "es") return region === "es" || region === "" ? "es-ES" : "es-419"
  if (base === "zh") return "zh-CN"
  const sameBase = LANGUAGES.find((l) => l.code.toLowerCase().split("-")[0] === base)
  return sameBase ? sameBase.code : null
}

export function resolveLanguage(
  preference: LanguagePreference,
  systemTags: readonly string[] = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language],
): LanguageCode {
  if (preference !== "system") return preference
  for (const tag of systemTags) {
    if (!tag) continue // navigator.language can be undefined outside a browser
    const match = matchLanguage(tag)
    if (match) return match
  }
  return "en-US"
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === "system" || LANGUAGES.some((l) => l.code === value)
}

type Vars = Record<string, string | number>

export function t(key: MessageKey, vars?: Vars): string {
  const template = useLocaleStore.getState().catalog.messages[key] ?? en[key]
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

/** Plugin line labels ("Session", "Weekly", ...) come from manifests; translate the known ones. */
export function tLabel(label: string): string {
  const key = `label.${label}` as MessageKey
  if (key in en) return t(key)
  // One of several of a kind ("Balance 2") keeps its number.
  const numbered = /^(.+) (\d+)$/.exec(label)
  const base = numbered && (`label.${numbered[1]}` as MessageKey)
  return base && base in en ? `${t(base)} ${numbered[2]}` : label
}

export function getLocale(): LanguageCode {
  return useLocaleStore.getState().locale
}

type LocaleStore = {
  preference: LanguagePreference
  locale: LanguageCode
  catalog: Catalog
  setPreference: (preference: LanguagePreference) => Promise<"applied" | "superseded" | "failed">
}

// A slower import must not overwrite a newer choice or get saved by the picker.
let latestRequest = 0

export const useLocaleStore = create<LocaleStore>((set) => ({
  preference: "system",
  locale: "en-US",
  catalog: english,
  setPreference: async (preference) => {
    const request = ++latestRequest
    const locale = resolveLanguage(preference)
    const language = LANGUAGES.find((l) => l.code === locale)!
    let catalog: Catalog
    try {
      catalog = await language.load()
    } catch (error) {
      console.error(`Failed to load translations for ${locale}:`, error)
      return request === latestRequest ? "failed" : "superseded"
    }
    if (request !== latestRequest) return "superseded"
    if (typeof document !== "undefined") document.documentElement.lang = locale
    set({ preference, locale, catalog })
    return "applied"
  },
}))
