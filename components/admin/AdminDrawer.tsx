'use client'

import { useEffect, useState } from 'react'
import { Loader2, Maximize2, X } from 'lucide-react'
import { ADMIN_EMBED_MESSAGE, withEmbeddedFlag } from '@/lib/admin/embed'
import { cx } from './ui'

/** Panneau latéral droit qui affiche une page existante de l’app (iframe) sans quitter l’admin. */
export default function AdminDrawer({
  open,
  title,
  path,
  onClose,
  onFullScreen,
}: {
  open: boolean
  title: string
  /** Chemin de la page à afficher, ex. `/chat/123`. */
  path: string | null
  onClose: () => void
  onFullScreen: () => void
}) {
  const [visible, setVisible] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!open) {
      setVisible(false)
      return
    }
    setLoaded(false)
    const frame = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(frame)
  }, [open, path])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === ADMIN_EMBED_MESSAGE && e.data.action === 'close') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('message', onMessage)
    }
  }, [open, onClose])

  if (!open || !path) return null

  return (
    <div className="fixed inset-0 z-[60]">
      <div
        className={cx(
          'absolute inset-0 bg-[#0A2540]/30 transition-opacity duration-200',
          visible ? 'opacity-100' : 'opacity-0'
        )}
        onClick={onClose}
      />
      <aside
        className={cx(
          'absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl transition-transform duration-200 ease-out sm:w-[640px] lg:w-[min(780px,55vw)]',
          visible ? 'translate-x-0' : 'translate-x-full'
        )}
        role="dialog"
        aria-label={title}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#E3E8EE] px-4">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[#0A2540]">{title}</p>
          <button
            type="button"
            onClick={onFullScreen}
            title="Ouvrir en plein écran"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#697386] transition hover:bg-[#EEF1F5] hover:text-[#0A2540]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Plein écran</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            title="Fermer (Échap)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#697386] transition hover:bg-[#EEF1F5] hover:text-[#0A2540]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative flex-1 bg-white">
          {!loaded && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white">
              <Loader2 className="h-5 w-5 animate-spin text-[#8792A2]" />
            </div>
          )}
          <iframe
            key={path}
            src={withEmbeddedFlag(path)}
            title={title}
            onLoad={() => setLoaded(true)}
            className="h-full w-full border-0"
          />
        </div>
      </aside>
    </div>
  )
}
