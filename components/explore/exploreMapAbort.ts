/** Suppress Mapbox AbortError noise during rapid style/source swaps on ExploreMap. */

export function isAbortLikeError(value: unknown): boolean {
  if (!value) return false
  if (typeof DOMException !== 'undefined' && value instanceof DOMException && value.name === 'AbortError') return true
  if (typeof value === 'string') {
    const lowered = value.toLowerCase()
    return lowered.includes('aborterror') || lowered.includes('signal is aborted') || lowered.includes('aborted without reason')
  }
  const maybeError = value as { name?: string; message?: string; cause?: unknown; code?: number }
  const name = String(maybeError.name || '').toLowerCase()
  const message = String(maybeError.message || '').toLowerCase()
  if (name === 'aborterror' || name.includes('abort')) return true
  if (maybeError.code === 20) return true
  if (message.includes('signal is aborted') || message.includes('aborterror') || message.includes('aborted without reason')) return true
  if (maybeError.cause && maybeError.cause !== value) return isAbortLikeError(maybeError.cause)
  return false
}

declare global {
  interface Window {
    __mytableAbortSuppressionInstalled?: boolean
  }
}

export function ensureGlobalAbortSuppression() {
  if (typeof window === 'undefined') return
  if (window.__mytableAbortSuppressionInstalled) return
  window.__mytableAbortSuppressionInstalled = true
  window.addEventListener('unhandledrejection', (event) => {
    if (!isAbortLikeError(event.reason)) return
    event.preventDefault()
    event.stopPropagation()
  }, { capture: true })
  window.addEventListener('error', (event) => {
    if (!isAbortLikeError(event.error || event.message)) return
    event.preventDefault()
    event.stopPropagation()
  }, { capture: true })
}

if (typeof window !== 'undefined') {
  ensureGlobalAbortSuppression()
}
