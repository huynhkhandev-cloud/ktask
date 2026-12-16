export const LOCALE_STORAGE_KEY = 'ktask.locale'
export const SUPPORTED_LOCALES = ['vi', 'en'] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export function normalizeLocale(raw: string | null | undefined): AppLocale | null {
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (lower === 'vi' || lower.startsWith('vi-') || lower.startsWith('vi_')) {
    return 'vi'
  }
  if (lower === 'en' || lower.startsWith('en-') || lower.startsWith('en_')) {
    return 'en'
  }
  return null
}

export function readStoredLocale(
  storage?: Pick<Storage, 'getItem'> | null,
): AppLocale | null {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null
    if (!store) return null
    return normalizeLocale(store.getItem(LOCALE_STORAGE_KEY))
  } catch {
    return null
  }
}

export function writeStoredLocale(
  locale: AppLocale,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null
    store?.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Storage may be unavailable (private mode / blocked cookies); choice lasts for visit.
  }
}

/**
 * Exact detection order per docs/features/18-internationalization.md:
 * 1. Saved choice (`ktask.locale` in local storage)
 * 2. Browser language (`vi*` -> `vi`, `en*` -> `en`)
 * 3. Default `vi`
 */
export function detectInitialLocale(options?: {
  storage?: Pick<Storage, 'getItem'> | null
  browserLanguages?: readonly string[]
  fallback?: AppLocale
}): AppLocale {
  const stored = readStoredLocale(options?.storage)
  if (stored) return stored

  const langs =
    options?.browserLanguages ??
    (typeof navigator !== 'undefined'
      ? navigator.languages?.length
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : [])

  for (const lang of langs) {
    const matched = normalizeLocale(lang)
    if (matched) return matched
  }

  return options?.fallback ?? 'vi'
}

export function applyDocumentLocale(locale: AppLocale): void {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = locale
  }
}
