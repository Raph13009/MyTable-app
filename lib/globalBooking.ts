/**
 * Formulaires globaux (#35) + matching (#37).
 * Classement : budget → distance → convives.
 * Si aucun menu ≤ budget client : référentiel bas GLOBAL_BUDGET_FLOOR_EUR (60).
 */

import { haversineDistanceKm } from '@/lib/geo'

export const GLOBAL_BOOKING_MARKER = '[[mt:global]]'
/** Locale client pour emails transactionnels (ex. `[[mt:lang:en]]`). */
export const LOCALE_MARKER_RE = /\[\[mt:lang:(fr|en)\]\]/i
export const GLOBAL_MAX_MATCHED_CHEFS = 3
export const GLOBAL_MAX_ACCEPTED = 1
/** Référentiel bas si aucun menu compatible (#37 / Raph). */
export const GLOBAL_BUDGET_FLOOR_EUR = 60

export const GLOBAL_BUDGET_MIN: Record<
  'repas_domicile' | 'cours_cuisine' | 'mise_en_demeure',
  number
> = {
  repas_domicile: 70,
  cours_cuisine: 60,
  mise_en_demeure: 250,
}

export type GlobalServiceType = keyof typeof GLOBAL_BUDGET_MIN

export type ChefMenuPrice = { chef_id: string; price: number | null }

export type GlobalMatchCandidate = {
  id: string
  name: string
  email: string | null
  phone: string | null
  latitude: number
  longitude: number
  min_guests: number | null
  max_guests: number | null
  availability_radius_km: number | null
  /** Prix menu le plus bas du chef (repas) ; null si aucun */
  cheapestMenuPrice: number | null
}

export type GlobalMatchInput = {
  serviceType: GlobalServiceType
  /** Budget max client (€/pers ou €/jour selon service) */
  budgetMax: number
  guestsCount: number
  latitude: number
  longitude: number
  radiusKm?: number
}

export function isGlobalBookingNotes(notes: string | null | undefined): boolean {
  return typeof notes === 'string' && notes.includes(GLOBAL_BOOKING_MARKER)
}

export function stripGlobalMarker(notes: string | null | undefined): string {
  if (!notes) return ''
  return notes.replace(GLOBAL_BOOKING_MARKER, '').replace(LOCALE_MARKER_RE, '').trim()
}

export function withGlobalMarker(notes: string | null | undefined): string {
  const body = (notes || '').trim()
  if (body.includes(GLOBAL_BOOKING_MARKER)) return body
  return body ? `${GLOBAL_BOOKING_MARKER}\n${body}` : GLOBAL_BOOKING_MARKER
}

export function getLocaleFromBookingNotes(notes: string | null | undefined): 'fr' | 'en' {
  if (typeof notes !== 'string') return 'fr'
  const match = notes.match(LOCALE_MARKER_RE)
  return match?.[1]?.toLowerCase() === 'en' ? 'en' : 'fr'
}

export function withLocaleMarker(notes: string | null | undefined, locale?: string | null): string {
  const lang = locale === 'en' ? 'en' : 'fr'
  const marker = `[[mt:lang:${lang}]]`
  const body = (notes || '').replace(LOCALE_MARKER_RE, '').trim()
  return body ? `${marker}\n${body}` : marker
}

export function validateGlobalBudget(
  serviceType: GlobalServiceType,
  budgetMax: number
): { ok: true } | { ok: false; min: number } {
  const min = GLOBAL_BUDGET_MIN[serviceType]
  if (!Number.isFinite(budgetMax) || budgetMax < min) {
    return { ok: false, min }
  }
  return { ok: true }
}

/**
 * Score budget : 0 = parfait (menu ≤ budget), sinon écart au-dessus.
 * Si aucun menu ≤ budget : compare avec floor 60 € (ne pas exclure).
 */
export function budgetRankScore(
  cheapestMenuPrice: number | null,
  budgetMax: number,
  floorEur: number = GLOBAL_BUDGET_FLOOR_EUR
): number {
  const refBudget = Math.max(budgetMax, floorEur)
  if (cheapestMenuPrice == null || !Number.isFinite(cheapestMenuPrice)) {
    // Pas de menu : pénalité moyenne (après ceux qui matchent)
    return 10_000 + Math.abs(refBudget - floorEur)
  }
  if (cheapestMenuPrice <= budgetMax) {
    return budgetMax - cheapestMenuPrice // plus proche du budget = mieux (petit score)
  }
  // Au-dessus du budget client : utiliser floor — écart vs floor
  return 1_000 + Math.max(0, cheapestMenuPrice - floorEur)
}

export function guestsRankScore(
  guestsCount: number,
  minGuests: number | null,
  maxGuests: number | null
): number {
  const min = minGuests == null ? 1 : minGuests
  const max = maxGuests == null ? 999 : maxGuests
  if (guestsCount >= min && guestsCount <= max) return 0
  if (guestsCount < min) return min - guestsCount
  return guestsCount - max
}

export function rankGlobalChefs(
  candidates: GlobalMatchCandidate[],
  input: GlobalMatchInput
): Array<GlobalMatchCandidate & { distanceKm: number; budgetScore: number; guestsScore: number }> {
  const radius = input.radiusKm ?? 100
  const ranked = candidates
    .map((c) => {
      const distanceKm = haversineDistanceKm(
        input.latitude,
        input.longitude,
        c.latitude,
        c.longitude
      )
      if (distanceKm > radius) return null
      const chefRadius = c.availability_radius_km
      if (chefRadius != null && Number.isFinite(chefRadius) && distanceKm > chefRadius) {
        return null
      }
      return {
        ...c,
        distanceKm,
        budgetScore: budgetRankScore(c.cheapestMenuPrice, input.budgetMax),
        guestsScore: guestsRankScore(input.guestsCount, c.min_guests, c.max_guests),
      }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)

  ranked.sort((a, b) => {
    if (a.budgetScore !== b.budgetScore) return a.budgetScore - b.budgetScore
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm
    if (a.guestsScore !== b.guestsScore) return a.guestsScore - b.guestsScore
    return a.id.localeCompare(b.id)
  })

  return ranked
}

export function selectTopGlobalChefs(
  candidates: GlobalMatchCandidate[],
  input: GlobalMatchInput,
  limit: number = GLOBAL_MAX_MATCHED_CHEFS
) {
  return rankGlobalChefs(candidates, input).slice(0, limit)
}

function toPositiveAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const amount = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return amount
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100
}

export type BookingAmountEstimate = {
  /** € / personne (repas, cours) ou € / jour (chef à demeure). */
  unitPrice: number | null
  estimatedTotal: number | null
}

/**
 * Total estimé d'une demande.
 * Repas et cours : budget €/personne × convives.
 * Chef à demeure : prix/jour × nombre de jours (1 si les dates ne sont pas encore connues).
 * Un menu (€/personne) prime sur le budget pour un repas. Un prix personnalisé est déjà un total.
 */
export function estimateBookingAmount(input: {
  serviceType: string | null | undefined
  budget?: number | string | null
  guestsCount?: number | string | null
  totalPrice?: number | string | null
  daysCount?: number | string | null
  menuPricePerPerson?: number | string | null
  isPriceCustom?: boolean | null
}): BookingAmountEstimate {
  const budget = toPositiveAmount(input.budget)
  const guests = toPositiveAmount(input.guestsCount)
  const totalPrice = toPositiveAmount(input.totalPrice)
  const days = toPositiveAmount(input.daysCount)
  const menuPrice = toPositiveAmount(input.menuPricePerPerson)

  if (input.isPriceCustom && totalPrice) {
    return { unitPrice: null, estimatedTotal: roundMoney(totalPrice) }
  }

  if (input.serviceType === 'mise_en_demeure') {
    const perDay = totalPrice ?? budget
    if (!perDay) return { unitPrice: null, estimatedTotal: null }
    return { unitPrice: perDay, estimatedTotal: roundMoney(perDay * (days ?? 1)) }
  }

  if (input.serviceType === 'repas_domicile' && menuPrice && guests) {
    return { unitPrice: menuPrice, estimatedTotal: roundMoney(menuPrice * guests) }
  }

  if (
    (input.serviceType === 'repas_domicile' || input.serviceType === 'cours_cuisine') &&
    budget &&
    guests
  ) {
    return { unitPrice: budget, estimatedTotal: roundMoney(budget * guests) }
  }

  if (totalPrice) return { unitPrice: null, estimatedTotal: roundMoney(totalPrice) }
  return { unitPrice: null, estimatedTotal: null }
}
