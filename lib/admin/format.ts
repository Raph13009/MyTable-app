export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand'

export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'refused'
  | 'expired'
  | 'validated_by_client'
  | 'cancelled'
  | 'completed'

export const STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: 'En attente', tone: 'brand' },
  accepted: { label: 'En cours', tone: 'info' },
  validated_by_client: { label: 'En cours', tone: 'info' },
  completed: { label: 'Confirmée', tone: 'success' },
  expired: { label: 'Expirée', tone: 'warning' },
  refused: { label: 'Refusée', tone: 'neutral' },
  cancelled: { label: 'Annulée', tone: 'neutral' },
}

export function statusMeta(status: string | null | undefined) {
  if (!status) return { label: '—', tone: 'neutral' as StatusTone }
  return STATUS_META[status] ?? { label: status, tone: 'neutral' as StatusTone }
}

/** Pending sans réponse chef depuis plus de 4 h → affiché comme expiré (comportement historique). */
const PENDING_NO_RESPONSE_HOURS = 4

export function effectiveStatus(booking?: { status: string; created_at?: string } | null) {
  if (!booking) return null
  if (booking.status === 'expired') return 'expired'
  if (booking.status === 'pending' && booking.created_at) {
    const created = new Date(booking.created_at).getTime()
    if (!Number.isNaN(created) && created <= Date.now() - PENDING_NO_RESPONSE_HOURS * 3_600_000) {
      return 'expired'
    }
  }
  return booking.status
}

export function relativeTime(iso: string | null | undefined) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffMs = Date.now() - date.getTime()
  const min = Math.floor(diffMs / 60_000)
  if (min < 1) return 'À l’instant'
  if (min < 60) return `Il y a ${min} min`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `Il y a ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Hier'
  if (days <= 7) return `Il y a ${days} j`
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export function shortDate(iso: string | null | undefined) {
  if (!iso) return '—'
  const date = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDelta(value: number | null) {
  if (value === null) return null
  if (value > 0) return `+${value}%`
  return `${value}%`
}
