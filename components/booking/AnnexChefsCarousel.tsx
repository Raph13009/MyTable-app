'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from '@/hooks/useTranslation'
import { annexCarouselAffordance } from '@/lib/annexCarousel'

type AnnexChefsCarouselProps = {
  children: ReactNode
  /** Recompute scroll affordances when the chef list changes. */
  itemCount: number
}

/**
 * Mobile: keep two cards readable, peek the next one, swipe + conditional arrows.
 * Desktop (sm+): plain 3-column grid — no arrows, no overflow scroll.
 */
export function AnnexChefsCarousel({ children, itemCount }: AnnexChefsCarouselProps) {
  const { t } = useTranslation()
  const trackRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return

    const isDesktop =
      typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches
    const next = annexCarouselAffordance(
      el.scrollLeft,
      el.scrollWidth,
      el.clientWidth,
      isDesktop
    )
    setCanPrev(next.canPrev)
    setCanNext(next.canNext)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return

    updateScrollState()
    const raf = requestAnimationFrame(updateScrollState)

    el.addEventListener('scroll', updateScrollState, { passive: true })
    window.addEventListener('resize', updateScrollState)

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null
    ro?.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('scroll', updateScrollState)
      window.removeEventListener('resize', updateScrollState)
      ro?.disconnect()
    }
  }, [itemCount, updateScrollState])

  const scrollByCard = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    const card = el.querySelector<HTMLElement>('[data-annex-card]')
    const gap = 12
    const amount = card ? card.offsetWidth + gap : Math.round(el.clientWidth * 0.45)
    el.scrollBy({ left: direction * amount, behavior: 'smooth' })
  }

  return (
    <div className="relative">
      {canPrev && (
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          className="absolute left-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-neutral-900 shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-sm transition hover:bg-white active:scale-95 sm:hidden"
          aria-label={t('booking.annexCarouselPrev')}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {canNext && (
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          className="absolute right-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-neutral-900 shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-sm transition hover:bg-white active:scale-95 sm:hidden"
          aria-label={t('booking.annexCarouselNext')}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      )}

      <div
        ref={trackRef}
        className="-mr-5 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1 pr-5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mr-0 sm:grid sm:snap-none sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 sm:pr-0 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </div>
  )
}
