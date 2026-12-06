'use client'

import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'
import { useTranslation } from '@/hooks/useTranslation'

export type AnnexChefCardData = {
  id: string
  name: string
  profile_picture: string | null
  dish_photos: string[]
  cuisine_style?: string | null
  min_guests: number | null
}

type AnnexChefCardProps = {
  chef: AnnexChefCardData
  selected: boolean
  disabled: boolean
  onToggle: (selected: boolean) => void
}

function firstName(name: string): string {
  return (name || '').trim().split(/\s+/)[0] || name
}

export function AnnexChefCard({
  chef,
  selected,
  disabled,
  onToggle,
}: AnnexChefCardProps) {
  const { t } = useTranslation()
  const displayName = `Chef ${firstName(chef.name)}`
  const heroUrl = chef.dish_photos[0] || chef.profile_picture
  const hero =
    getOptimizedSupabaseImageUrl(heroUrl, 640, 75, true) ?? heroUrl
  const portrait =
    getOptimizedSupabaseImageUrl(chef.profile_picture, 160, 75, true) ??
    chef.profile_picture
  const cuisine = (chef.cuisine_style || '').trim()

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      aria-disabled={disabled && !selected}
      disabled={disabled && !selected}
      onClick={() => {
        if (disabled && !selected) return
        onToggle(!selected)
      }}
      className={`group relative aspect-[3/4] w-full overflow-hidden rounded-[22px] text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBCF03] ${
        selected
          ? 'ring-[3px] ring-[#FBCF03] shadow-[0_10px_28px_rgba(251,207,3,0.28)]'
          : disabled
            ? 'opacity-45 cursor-not-allowed'
            : 'hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.14)]'
      }`}
    >
      {hero ? (
        <img
          src={hero}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 bg-neutral-200" />
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />

      <div className="absolute left-3 top-3 h-11 w-11 overflow-hidden rounded-full border-2 border-white bg-white/90 shadow-[0_4px_12px_rgba(0,0,0,0.25)]">
        {portrait ? (
          <img src={portrait} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-neutral-600">
            {displayName.slice(5, 6).toUpperCase() || '?'}
          </div>
        )}
      </div>

      {selected && (
        <div className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#FBCF03] text-neutral-900 shadow-md">
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 011.414-1.414L8.5 11.586l6.543-6.543a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 px-3.5 pb-3.5 pt-12">
        <p className="truncate text-[15px] font-semibold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] sm:text-[16px]">
          {displayName}
        </p>
        <p className="mt-1 truncate text-[12px] font-medium text-[#FBCF03] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-[13px]">
          {cuisine || t('booking.annexCuisineFallback')}
        </p>
        {typeof chef.min_guests === 'number' && chef.min_guests > 0 && (
          <p className="mt-1 truncate text-[11px] font-medium text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] sm:text-[12px]">
            {t('booking.annexFromGuests', { count: chef.min_guests })}
          </p>
        )}
      </div>
    </button>
  )
}
