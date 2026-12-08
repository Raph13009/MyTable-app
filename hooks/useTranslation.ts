'use client'

import { useState, useEffect, useMemo } from 'react'
import { resolveLocale, syncLocaleQueryParam, type Locale } from '@/lib/i18n'
import frMessages from '@/messages/fr.json'
import enMessages from '@/messages/en.json'

type Messages = typeof frMessages

const messages: Record<Locale, Messages> = {
  fr: frMessages,
  en: enMessages,
}

/**
 * Professional translation hook with browser detection and persistence
 * Usage: const t = useTranslation()
 * t('common.loading') => "Chargement..." (fr) or "Loading..." (en)
 */
export function useTranslation(options?: { initialLocale?: Locale }) {
  // Prefer server-provided locale (e.g. ?lang= from WordPress) to avoid FR flash before hydration.
  const [locale, setLocaleState] = useState<Locale>(options?.initialLocale ?? 'fr')

  // Sync with URL/localStorage changes (other tabs) and custom events (same tab)
  useEffect(() => {
    const handleLocaleChange = () => {
      const newLocale = resolveLocale()
      setLocaleState(newLocale)
      if (typeof document !== 'undefined') {
        document.documentElement.lang = newLocale
      }
    }

    // Ensure client locale is applied after hydration to avoid SSR/client mismatch.
    handleLocaleChange()

    window.addEventListener('storage', handleLocaleChange)
    window.addEventListener('localechange', handleLocaleChange)
    window.addEventListener('popstate', handleLocaleChange)

    return () => {
      window.removeEventListener('storage', handleLocaleChange)
      window.removeEventListener('localechange', handleLocaleChange)
      window.removeEventListener('popstate', handleLocaleChange)
    }
  }, [])

  const t = useMemo(() => {
    const currentMessages = messages[locale]

    return (key: string, params?: Record<string, string | number>): string => {
      const keys = key.split('.')
      let value: any = currentMessages

      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k as keyof typeof value]
        } else {
          console.warn(`Translation key not found: ${key}`)
          return key
        }
      }

      if (typeof value !== 'string') {
        console.warn(`Translation value is not a string: ${key}`)
        return key
      }

      // Replace parameters
      if (params) {
        return value.replace(/\{\{(\w+)\}\}/g, (match, paramKey) => {
          return params[paramKey]?.toString() || match
        })
      }

      return value
    }
  }, [locale])

  const changeLocale = (newLocale: Locale) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('locale', newLocale)
      syncLocaleQueryParam(newLocale)
      document.documentElement.lang = newLocale
      setLocaleState(newLocale)
      window.dispatchEvent(new Event('localechange'))
    } else {
      setLocaleState(newLocale)
    }
  }

  return {
    t,
    locale,
    changeLocale,
  }
}
