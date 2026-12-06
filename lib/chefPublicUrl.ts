import { getBaseUrl } from '@/lib/utils'
import type { Locale } from '@/lib/i18n'

/**
 * Public WordPress → WebApp deep link: interactive map with the chef profile open.
 * Uses the stable unique chef slug. Keep /book/{slug} for the booking funnel.
 */
export function buildChefMapProfilePath(slug: string, lang?: Locale | null): string {
  const params = new URLSearchParams()
  params.set('chef', slug)
  if (lang === 'fr' || lang === 'en') params.set('lang', lang)
  return `/explore?${params.toString()}`
}

/** Absolute production (or env) URL for admin copy/open. */
export function buildChefMapProfileUrl(
  slug: string,
  options?: { lang?: Locale | null; origin?: string }
): string {
  const origin = getBaseUrl(options?.origin).replace(/\/$/, '')
  return `${origin}${buildChefMapProfilePath(slug, options?.lang)}`
}
