/** #21 — reprise admin d’une demande épuisée (1–2 chefs, jusqu’à 2 accepts). */

export const MANUAL_REASSIGN_MARKER = '[[mt:reassign]]'
export const MANUAL_REASSIGN_MAX_CHEFS = 2
export const MANUAL_REASSIGN_MAX_ACCEPTED = 2

export function isManualReassignNotes(notes: string | null | undefined): boolean {
  return typeof notes === 'string' && notes.includes(MANUAL_REASSIGN_MARKER)
}

export function withManualReassignMarker(notes: string | null | undefined): string {
  const body = (notes || '').trim()
  if (body.includes(MANUAL_REASSIGN_MARKER)) return body
  return body ? `${MANUAL_REASSIGN_MARKER}\n${body}` : MANUAL_REASSIGN_MARKER
}

export function stripManualReassignMarker(notes: string | null | undefined): string {
  if (!notes) return ''
  return notes.replace(MANUAL_REASSIGN_MARKER, '').trim()
}
