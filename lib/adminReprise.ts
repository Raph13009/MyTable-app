/** Markers used by admin "demandes à reprendre" / manual reassign. */

export const REASSIGN_CLONE_MARKER = '[[mt:reassign]]'
export const REASSIGNED_PREFIX = '[[mt:reassigned:'

export function isReassignCloneNotes(notes: string | null | undefined): boolean {
  return typeof notes === 'string' && notes.includes(REASSIGN_CLONE_MARKER)
}

export function isAlreadyReassignedNotes(notes: string | null | undefined): boolean {
  return typeof notes === 'string' && notes.includes(REASSIGNED_PREFIX)
}

/** Open for the admin reprise queue (expired/refused source, not yet handled). */
export function isOpenForAdminReprise(
  status: string,
  notes: string | null | undefined
): boolean {
  if (status !== 'expired' && status !== 'refused') return false
  if (isReassignCloneNotes(notes)) return false
  if (isAlreadyReassignedNotes(notes)) return false
  return true
}

export function appendReassignedMarker(
  notes: string | null | undefined,
  tag: string
): string {
  const marker = `${REASSIGNED_PREFIX}${tag}]]`
  const base = typeof notes === 'string' ? notes.trim() : ''
  if (base.includes(REASSIGNED_PREFIX)) return base
  return base ? `${base}\n${marker}` : marker
}
