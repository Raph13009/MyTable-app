/**
 * Pages ouvertes dans le panneau latéral de l’admin (iframe `?embedded=1`).
 * Elles préviennent la fenêtre parente plutôt que de naviguer elles-mêmes.
 */
export const ADMIN_EMBED_MESSAGE = 'mytable-admin-embed'

export function withEmbeddedFlag(path: string) {
  return `${path}${path.includes('?') ? '&' : '?'}embedded=1`
}

export function isAdminEmbedded() {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('embedded') === '1'
}

/** Demande au panneau admin de se fermer. */
export function closeAdminEmbed() {
  window.parent.postMessage({ type: ADMIN_EMBED_MESSAGE, action: 'close' }, window.location.origin)
}
