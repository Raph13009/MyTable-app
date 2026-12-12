'use client'

import { createContext, useEffect, useState, type ReactNode } from 'react'
import { getLocaleFromUrl, resolveLocale, writeAppLocaleCookie, type Locale } from '@/lib/i18n'

export const LocaleContext = createContext<Locale>('fr')

/**
 * Holds the locale for the whole app. The first value comes from the server
 * (WordPress page language, ?lang=, or the app cookie) so the map and booking
 * forms render in the right language without a French flash.
 */
export default function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale
  children: ReactNode
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale)

  useEffect(() => {
    const apply = (next: Locale) => {
      setLocale(next)
      document.documentElement.lang = next
      writeAppLocaleCookie(next)
    }

    apply(resolveLocale())

    const onChange = () => apply(resolveLocale())
    const onPop = () => {
      const fromUrl = getLocaleFromUrl()
      if (fromUrl) apply(fromUrl)
    }

    window.addEventListener('localechange', onChange)
    window.addEventListener('storage', onChange)
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('localechange', onChange)
      window.removeEventListener('storage', onChange)
      window.removeEventListener('popstate', onPop)
    }
  }, [])

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}
