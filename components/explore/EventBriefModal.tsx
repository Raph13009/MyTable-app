'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '@/hooks/useTranslation'
import { getMinBookingDate } from '@/lib/dateUtils'
import {
  isExploreEventBriefComplete,
  normalizeExploreEventBrief,
  type ExploreEventBrief,
} from '@/lib/exploreEventBrief'
import {
  trackExploreBriefSkipped,
  trackExploreBriefSubmitted,
  trackExploreBriefViewed,
} from '@/lib/analytics/booking-funnel'

type EventBriefModalProps = {
  open: boolean
  initialCity: string
  onComplete: (brief: ExploreEventBrief) => void
  onSkip: () => void
}

export function EventBriefModal({
  open,
  initialCity,
  onComplete,
  onSkip,
}: EventBriefModalProps) {
  const { t } = useTranslation()
  const [date, setDate] = useState('')
  const [city, setCity] = useState(initialCity)
  const [guests, setGuests] = useState(2)
  const minDate = getMinBookingDate()
  const openedAt = useRef<number | null>(null)

  useEffect(() => {
    if (initialCity) setCity(initialCity)
  }, [initialCity])

  useEffect(() => {
    if (!open) return
    openedAt.current = Date.now()
    trackExploreBriefViewed()
  }, [open])

  const complete = useMemo(
    () => isExploreEventBriefComplete({ date, city, guests }),
    [date, city, guests]
  )

  if (!open || typeof document === 'undefined') return null

  const dwellMs = () =>
    openedAt.current != null ? Math.max(0, Date.now() - openedAt.current) : undefined

  const handleSubmit = () => {
    const brief = normalizeExploreEventBrief({ date, city, guests })
    if (!brief) return
    trackExploreBriefSubmitted({ dwell_ms: dwellMs() })
    onComplete(brief)
  }

  const handleSkip = () => {
    trackExploreBriefSkipped({ dwell_ms: dwellMs() })
    onSkip()
  }

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[1px]" aria-hidden />
      <div
        data-area="explore"
        data-control="event-brief"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-brief-title"
        className="relative z-[111] w-full max-w-md rounded-t-3xl bg-white px-5 pb-6 pt-5 shadow-xl sm:rounded-3xl sm:px-6 sm:pb-7 sm:pt-6"
      >
        <h2
          id="event-brief-title"
          className="text-xl font-semibold tracking-tight text-neutral-900"
        >
          {t('explore.eventBrief.title')}
        </h2>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-800">
              {t('explore.eventBrief.when')}
            </label>
            <input
              type="date"
              value={date}
              min={minDate}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-3 text-[15px] focus:border-[#FBCF03] focus:outline-none focus:ring-2 focus:ring-[#FBCF03]/25"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-800">
              {t('explore.eventBrief.where')}
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t('explore.eventBrief.wherePlaceholder')}
              autoComplete="address-level2"
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-3 text-[15px] placeholder:text-neutral-400 focus:border-[#FBCF03] focus:outline-none focus:ring-2 focus:ring-[#FBCF03]/25"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-800">
              {t('explore.eventBrief.howMany')}
            </label>
            <div className="flex items-center justify-between rounded-xl border border-neutral-300 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setGuests((g) => Math.max(1, g - 1))}
                className="h-9 w-9 rounded-full border border-neutral-200 text-lg font-medium text-neutral-800 hover:bg-neutral-50"
                aria-label={t('booking.decrease')}
              >
                −
              </button>
              <span className="min-w-[2rem] text-center text-base font-semibold text-neutral-900">
                {guests}
              </span>
              <button
                type="button"
                onClick={() => setGuests((g) => Math.min(60, g + 1))}
                className="h-9 w-9 rounded-full border border-neutral-200 text-lg font-medium text-neutral-800 hover:bg-neutral-50"
                aria-label={t('booking.increase')}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={!complete}
            onClick={handleSubmit}
            className={`w-full rounded-full py-3.5 text-base font-semibold transition ${
              complete
                ? 'bg-[#FBCF03] text-black hover:bg-[#E6BA00]'
                : 'cursor-not-allowed bg-neutral-200 text-neutral-500'
            }`}
          >
            {t('explore.eventBrief.seeChefs')}
          </button>
          <button
            type="button"
            onClick={handleSkip}
            className="text-sm font-medium text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
          >
            {t('explore.eventBrief.skip')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
