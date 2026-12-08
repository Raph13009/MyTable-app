/** Shared chef display formatters for explore cards, map bubbles, and popups. */

export function formatChefNameWithPrefix(name: string, fallback = 'Chef'): string {
  const firstName = (name || '').trim().split(/\s+/)[0] || ''
  return firstName ? `Chef ${firstName}` : fallback
}

export function formatPrice(price: number | null): string {
  if (typeof price !== 'number' || !Number.isFinite(price)) return 'Prix sur demande'
  return `${Math.round(price)}€`
}

export function formatGuestsRange(
  minGuests: number | null,
  maxGuests: number | null,
  locale: string
): string {
  const isFr = locale === 'fr'
  if (typeof minGuests === 'number' && typeof maxGuests === 'number') {
    return isFr ? `De ${minGuests} à ${maxGuests} personnes` : `From ${minGuests} to ${maxGuests} people`
  }
  if (typeof minGuests === 'number') {
    return isFr ? `À partir de ${minGuests} personnes` : `From ${minGuests} people`
  }
  if (typeof maxGuests === 'number') {
    return isFr ? `Jusqu'à ${maxGuests} personnes` : `Up to ${maxGuests} people`
  }
  return isFr ? 'Convives non précisés' : 'Guests not specified'
}

export function formatPricePerPerson(price: number | null, locale: string): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return locale === 'en' ? `${Math.round(price)}€ / guest` : `${Math.round(price)} €/pers.`
}
