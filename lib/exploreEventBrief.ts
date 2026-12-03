export const EXPLORE_EVENT_BRIEF_STORAGE_KEY = 'mytable.exploreEventBrief.v1'
export const EXPLORE_EVENT_BRIEF_DISMISSED_KEY = 'mytable.exploreEventBrief.dismissed.v1'

export type ExploreEventBrief = {
  date: string
  city: string
  guests: number
  updatedAt: number
}

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function normalizeExploreEventBrief(input: {
  date?: unknown
  city?: unknown
  guests?: unknown
}): ExploreEventBrief | null {
  const date = typeof input.date === 'string' ? input.date.trim() : ''
  const city = typeof input.city === 'string' ? input.city.trim() : ''
  const guestsRaw =
    typeof input.guests === 'number'
      ? input.guests
      : typeof input.guests === 'string'
      ? parseInt(input.guests, 10)
      : NaN
  const guests = Number.isFinite(guestsRaw) ? Math.max(1, Math.min(60, Math.floor(guestsRaw))) : NaN

  if (!isValidDateString(date) || city.length < 2 || !Number.isFinite(guests)) {
    return null
  }

  return {
    date,
    city,
    guests,
    updatedAt: Date.now(),
  }
}

export function isExploreEventBriefComplete(brief: {
  date: string
  city: string
  guests: number | string
}): boolean {
  return normalizeExploreEventBrief(brief) !== null
}

export function readExploreEventBriefFromSearchParams(
  params: URLSearchParams | { get(name: string): string | null }
): ExploreEventBrief | null {
  return normalizeExploreEventBrief({
    date: params.get('date'),
    city: params.get('city'),
    guests: params.get('guests'),
  })
}

export function buildBookHrefWithEventBrief(
  slug: string,
  brief: ExploreEventBrief | null
): string {
  const base = `/book/${encodeURIComponent(slug)}`
  if (!brief) return base
  const qs = new URLSearchParams({
    date: brief.date,
    city: brief.city,
    guests: String(brief.guests),
  })
  return `${base}?${qs.toString()}`
}

export function readExploreEventBriefFromSession(): ExploreEventBrief | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(EXPLORE_EVENT_BRIEF_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ExploreEventBrief
    return normalizeExploreEventBrief(parsed)
  } catch {
    return null
  }
}

export function writeExploreEventBriefToSession(brief: ExploreEventBrief): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(EXPLORE_EVENT_BRIEF_STORAGE_KEY, JSON.stringify(brief))
}

export function clearExploreEventBriefSession(): void {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(EXPLORE_EVENT_BRIEF_STORAGE_KEY)
}

export function wasExploreEventBriefDismissed(): boolean {
  if (typeof window === 'undefined') return false
  return sessionStorage.getItem(EXPLORE_EVENT_BRIEF_DISMISSED_KEY) === '1'
}

export function markExploreEventBriefDismissed(): void {
  if (typeof window === 'undefined') return
  sessionStorage.setItem(EXPLORE_EVENT_BRIEF_DISMISSED_KEY, '1')
}
