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

/** Set on guidemytable.fr from the page path (`/en` → en). Sent to the app on the next click. */
export const WP_LANG_COOKIE = 'gmt_wp_lang'

/** Last locale chosen or resolved on the app itself. */
export const APP_LOCALE_COOKIE = 'gmt_locale'

const WP_HOSTS = new Set(['guidemytable.fr', 'www.guidemytable.fr'])

/** In-session override (language switcher, embed postMessage). Wins over the original referrer. */
let runtimeLocale: Locale | null = null

export function localeFromLangParam(value?: string | string[] | null): Locale | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw == null || String(raw).trim() === '') return null
  const lang = String(raw).trim().toLowerCase().replace('_', '-').split('-')[0]
  return isLocale(lang) ? lang : null
}

function wordpressUrl(value?: string | null): URL | null {
  if (!value) return null
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/\.$/, '').toLowerCase()
    if (!WP_HOSTS.has(host)) return null
    return url
  } catch {
    return null
  }
}

/**
 * Locale carried by a WordPress page URL.
 * English pages are under `/en`. An origin-only URL (`https://guidemytable.fr/`) has no path
 * signal — WordPress sends that when Referrer-Policy strips the path.
 */
export function getLocaleFromPageUrl(value?: string | null): Locale | null {
  const url = wordpressUrl(value)
  if (!url) return null
  const segments = url.pathname.split('/').filter(Boolean)
  if (segments.length === 0) return null
  if (segments[0].toLowerCase() === 'en') return 'en'
  return 'fr'
}

export function isWordPressReferrer(value?: string | null): boolean {
  return wordpressUrl(value) != null
}

export type IncomingLocaleInput = {
  langParam?: string | null
  referer?: string | null
  wpLangCookie?: string | null
  appLocaleCookie?: string | null
}

/**
 * Locale for this request.
 * `?lang=` > WordPress path (`/en`) > WP cookie when the referrer is WordPress
 * > app locale cookie > null (caller falls back to stored/browser/fr).
 */
export function resolveIncomingLocale(input: IncomingLocaleInput): Locale | null {
  const fromParam = localeFromLangParam(input.langParam)
  if (fromParam) return fromParam

  const fromPage = getLocaleFromPageUrl(input.referer)
  if (fromPage) return fromPage

  if (isWordPressReferrer(input.referer) && isLocale(input.wpLangCookie)) {
    return input.wpLangCookie
  }

  if (isLocale(input.appLocaleCookie)) return input.appLocaleCookie

  return null
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

export function writeAppLocaleCookie(locale: Locale): void {
  if (typeof document === 'undefined') return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${APP_LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
}

/** Apply a locale for the rest of this page load (switcher or embed message). */
export function setRuntimeLocale(locale: Locale): void {
  runtimeLocale = locale
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
    writeAppLocaleCookie(locale)
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('localechange'))
  }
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
 * runtime choice > `?lang=` > WordPress page path > WP cookie (when the referrer is WordPress)
 * > app cookie > localStorage > navigator > `fr`.
 * Never writes localStorage — only the language selector should persist a choice.
 */
export function resolveLocale(): Locale {
  if (typeof window === 'undefined') return defaultLocale

  if (runtimeLocale) return runtimeLocale

  const fromUrl = getLocaleFromUrl()
  if (fromUrl) return fromUrl

  const referrer = document.referrer
  const fromPage = getLocaleFromPageUrl(referrer)
  if (fromPage) return fromPage

  if (isWordPressReferrer(referrer)) {
    const wpLang = readCookie(WP_LANG_COOKIE)
    if (isLocale(wpLang)) return wpLang
  }

  const appLang = readCookie(APP_LOCALE_COOKIE)
  if (isLocale(appLang)) return appLang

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
  writeAppLocaleCookie(locale)
  runtimeLocale = locale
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
