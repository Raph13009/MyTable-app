'use client'

import { useContext, useMemo } from 'react'
import { LocaleContext } from '@/components/LocaleProvider'
import { setRuntimeLocale, syncLocaleQueryParam, type Locale } from '@/lib/i18n'
import frMessages from '@/messages/fr.json'
import enMessages from '@/messages/en.json'

type Messages = typeof frMessages

const messages: Record<Locale, Messages> = {
  fr: frMessages,
  en: enMessages,
}

/**
 * Translation hook. Locale comes from LocaleProvider, which is seeded on the
 * server from the WordPress page (`/en`), `?lang=`, or the saved choice.
 */
export function useTranslation() {
  const locale = useContext(LocaleContext)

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

      if (params) {
        return value.replace(/\{\{(\w+)\}\}/g, (match, paramKey) => {
          return params[paramKey]?.toString() || match
        })
      }

      return value
    }
  }, [locale])

  const changeLocale = (newLocale: Locale) => {
    if (typeof window === 'undefined') return
    localStorage.setItem('locale', newLocale)
    syncLocaleQueryParam(newLocale)
    setRuntimeLocale(newLocale)
  }

  return {
    t,
    locale,
    changeLocale,
  }
}
