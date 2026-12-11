import {
  normalizeMenuLines,
  sumExtrasTotal,
  sumMenuLinesTotal,
  type BookingExtraLine,
  type BookingMenuLine,
} from '@/lib/bookingMenuLines'

/**
 * Calcul du montant total d'une réservation selon le type de service
 *
 * @param menuLines - (#28) lignes menu avec quantité ; si présentes (repas), remplacent menuPrice×guests
 * @param extras - { name, price, quantity? } — quantity défaut 1 (legacy)
 */
export function calculateBookingTotal(
  serviceType: 'repas_domicile' | 'cours_cuisine' | 'mise_en_demeure' | null | undefined,
  options: {
    menuPrice?: number | string | null
    guestsCount?: number | string | null
    budget?: number | string | null
    totalPrice?: number | string | null
    periodDaysCount?: number | string | null
    isPriceCustom?: boolean | null
    extras?: Array<{ name: string; price: number | string; quantity?: number | string }> | null
    menuLines?: BookingMenuLine[] | null
  }
): number {
  const normalizeNumber = (value: number | string | null | undefined) => {
    if (value === null || value === undefined) return 0
    if (typeof value === 'string') {
      const parsed = parseFloat(value)
      return isNaN(parsed) ? 0 : parsed
    }
    return value
  }

  const {
    menuPrice = 0,
    guestsCount = 0,
    budget = 0,
    totalPrice = 0,
    periodDaysCount = 0,
    isPriceCustom = false,
    extras = [],
    menuLines = null,
  } = options

  // Prix personnalisé saisi par le chef: total final forcé (sans addition automatique des extras)
  if (isPriceCustom) {
    return normalizeNumber(totalPrice)
  }

  const extrasTotal = sumExtrasTotal((extras || []) as BookingExtraLine[])
  const resolvedMenuLines = normalizeMenuLines(menuLines)

  switch (serviceType) {
    case 'repas_domicile': {
      if (resolvedMenuLines.length > 0) {
        return sumMenuLinesTotal(resolvedMenuLines) + extrasTotal
      }
      const safeMenuPrice = normalizeNumber(menuPrice)
      const safeGuestsCount = normalizeNumber(guestsCount)
      if (safeMenuPrice > 0) {
        return safeMenuPrice * safeGuestsCount + extrasTotal
      }
      // Demande globale : pas de menu, le budget client est un prix par personne.
      const safeBudget = normalizeNumber(budget)
      if (safeBudget > 0 && safeGuestsCount > 0) {
        return safeBudget * safeGuestsCount + extrasTotal
      }
      return extrasTotal
    }

    case 'cours_cuisine': {
      const safeBudget = normalizeNumber(budget)
      const safeCourseGuestsCount = normalizeNumber(guestsCount)
      return safeBudget * safeCourseGuestsCount + extrasTotal
    }

    case 'mise_en_demeure': {
      const safeTotalPrice = normalizeNumber(totalPrice)
      const safePeriodDaysCount = normalizeNumber(periodDaysCount)
      return safeTotalPrice * safePeriodDaysCount + extrasTotal
    }

    default:
      console.warn(`[calculateBookingTotal] Unknown service type: ${serviceType}, returning extras only`)
      return extrasTotal
  }
}
