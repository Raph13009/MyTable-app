/**
 * i18n Configuration
 * Professional internationalization system with browser detection and persistence
 */

export type Locale = 'fr' | 'en'

export const defaultLocale: Locale = 'fr'
export const supportedLocales: Locale[] = ['fr', 'en']

export function isLocale(value: unknown): value is Locale {
  return value === 'fr' || value === 'en'
}

/** Read `?lang=` from the current URL without mutating localStorage. */
export function getLocaleFromUrl(search?: string): Locale | null {
  if (typeof window === 'undefined' && search == null) return null
  const raw =
    search != null
      ? new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('lang')
      : new URLSearchParams(window.location.search).get('lang')
  if (!raw) return null
  const lang = raw.trim().toLowerCase().replace('_', '-').split('-')[0]
  return isLocale(lang) ? lang : null
}

/**
 * Resolve display locale:
 * URL `?lang=` > localStorage > navigator > `fr`.
 * Never writes localStorage — only the language selector should persist a choice.
 */
export function resolveLocale(): Locale {
  if (typeof window === 'undefined') return defaultLocale

  const fromUrl = getLocaleFromUrl()
  if (fromUrl) return fromUrl

  const stored = localStorage.getItem('locale')
  if (isLocale(stored)) return stored

  return detectNavigatorLocale()
}

function detectNavigatorLocale(): Locale {
  if (typeof window === 'undefined') return defaultLocale
  const browserLang = navigator.language || (navigator as any).userLanguage
  const lang = String(browserLang || '')
    .split('-')[0]
    .toLowerCase()
  if (lang === 'en') return 'en'
  if (lang === 'fr') return 'fr'
  return defaultLocale
}

/**
 * Detect browser language with fallback.
 * Prefer resolveLocale() for display; this keeps the previous public API.
 */
export function detectBrowserLocale(): Locale {
  return resolveLocale()
}

/**
 * Set locale and persist to localStorage
 */
export function setLocale(locale: Locale): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('locale', locale)
  // Reload to apply changes
  window.location.reload()
}

/**
 * Get current locale
 */
export function getLocale(): Locale {
  if (typeof window === 'undefined') return defaultLocale
  return resolveLocale()
}

/** Keep `?lang=` in sync with the selector without adding a history entry. */
export function syncLocaleQueryParam(locale: Locale): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('lang', locale)
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    // ignore
  }
}

/** Parse a WordPress/html lang value (`en`, `en-US`, `fr_FR`) into an app locale. */
export function parseEmbedSearchLocale(value?: string | string[] | null): Locale {
  const raw = Array.isArray(value) ? value[0] : value
  const lang = String(raw || '')
    .trim()
    .toLowerCase()
    .replace('_', '-')
    .split('-')[0]
  if (lang === 'en') return 'en'
  if (lang === 'fr') return 'fr'
  return defaultLocale
}
