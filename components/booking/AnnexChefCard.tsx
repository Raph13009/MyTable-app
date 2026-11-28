'use client'

import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'
import { useTranslation } from '@/hooks/useTranslation'

export type AnnexChefCardData = {
  id: string
  name: string
  profile_picture: string | null
  dish_photos: string[]
  min_guests: number | null
}

type AnnexChefCardProps = {
  chef: AnnexChefCardData
  selected: boolean
  disabled: boolean
  onToggle: (selected: boolean) => void
  onViewProfile: () => void
}

function firstName(name: string): string {
  return (name || '').trim().split(/\s+/)[0] || name
}

export function AnnexChefCard({
  chef,
  selected,
  disabled,
  onToggle,
  onViewProfile,
}: AnnexChefCardProps) {
  const { t } = useTranslation()
  const displayName = firstName(chef.name)
  const dishPhotos = chef.dish_photos.slice(0, 3)
  const portrait =
    getOptimizedSupabaseImageUrl(chef.profile_picture, 160, 75, true) ??
    chef.profile_picture

  return (
    <div
      role="checkbox"
      aria-checked={selected}
      aria-disabled={disabled && !selected}
      tabIndex={disabled && !selected ? -1 : 0}
      onClick={() => {
        if (disabled && !selected) return
        onToggle(!selected)
      }}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          if (disabled && !selected) return
          onToggle(!selected)
        }
      }}
      className={`rounded-2xl border bg-white p-3 sm:p-3.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#FBCF03]/50 focus-visible:ring-offset-2 ${
        selected
          ? 'border-[#FBCF03] shadow-[0_0_0_2px_#FBCF03,0_6px_16px_rgba(251,207,3,0.18)]'
          : disabled
          ? 'border-neutral-200 opacity-50 cursor-not-allowed'
          : 'border-neutral-200 hover:border-[#FBCF03]/50 cursor-pointer'
      }`}
    >
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
          {portrait ? (
            <img
              src={portrait}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-neutral-500">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-neutral-900">
            Chef {displayName}
          </p>
          {typeof chef.min_guests === 'number' && chef.min_guests > 0 && (
            <p className="mt-0.5 text-xs text-neutral-500">
              {t('booking.annexFromGuests', { count: chef.min_guests })}
            </p>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onViewProfile()
            }}
            className="mt-1.5 text-xs font-semibold text-neutral-800 underline underline-offset-2 hover:text-black"
          >
            {t('explore.viewProfile')}
          </button>
        </div>
        <div
          className={`mt-1 h-5 w-5 shrink-0 rounded-md border ${
            selected
              ? 'border-[#FBCF03] bg-[#FBCF03]'
              : 'border-neutral-300 bg-white'
          }`}
          aria-hidden
        >
          {selected && (
            <svg className="h-full w-full text-black" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 011.414-1.414L8.5 11.586l6.543-6.543a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>
      </div>

      {dishPhotos.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {dishPhotos.map((url, index) => {
            const src = getOptimizedSupabaseImageUrl(url, 240, 70, true) ?? url
            return (
              <div
                key={`${chef.id}-dish-${index}`}
                className="relative aspect-[4/3] overflow-hidden rounded-lg bg-neutral-100"
              >
                <img
                  src={src}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
