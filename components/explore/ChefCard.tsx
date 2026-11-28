'use client'

import { ExploreChef } from './types'
import { useTranslation } from '@/hooks/useTranslation'
import { useProfileNavigation } from '@/hooks/useProfileNavigation'
import { trackEvent } from '@/lib/analytics/track'
import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'

interface ChefCardProps {
  chef: ExploreChef
  onHover?: (chefId: string | null) => void
  isHighlighted?: boolean
  isOutOfRange?: boolean
  onMountRef?: (chefId: string, element: HTMLElement | null) => void
  onChefNameClick?: (chefId: string) => void
  forceMobileStyle?: boolean
  /** Version compacte (drawer tablette) pour afficher 2 cards à mi-hauteur */
  compact?: boolean
  /** When true, profile links break out of iframe (window.top) for full-screen navigation */
  breakOutOfIframe?: boolean
  /** Horizontal card layout for desktop list mode */
  horizontal?: boolean
  /** Opens the in-map chef profile panel instead of an external link */
  onViewProfile?: (chef: ExploreChef) => void
}

function formatPrice(price: number | null): string {
  if (typeof price !== 'number' || !Number.isFinite(price)) return 'Prix sur demande'
  return `${Math.round(price)}€`
}

function formatGuestsRange(
  minGuests: number | null,
  maxGuests: number | null,
  locale: string
): string {
  const isFr = locale === 'fr'
  if (typeof minGuests === 'number' && typeof maxGuests === 'number') {
    return isFr ? `De ${minGuests} à ${maxGuests} personnes` : `From ${minGuests} to ${maxGuests} people`
  }
  if (typeof minGuests === 'number') {
    return isFr ? `À partir de ${minGuests} personnes` : `From ${minGuests} people`
  }
  if (typeof maxGuests === 'number') {
    return isFr ? `Jusqu'à ${maxGuests} personnes` : `Up to ${maxGuests} people`
  }
  return isFr ? 'Convives non précisés' : 'Guests not specified'
}

function formatChefNameWithPrefix(name: string): string {
  const firstName = (name || '').trim().split(/\s+/)[0] || ''
  return firstName ? `Chef ${firstName}` : 'Chef'
}

function DishImage({
  url,
  alt,
  sizes,
}: {
  url: string | null
  alt: string
  sizes: string
}) {
  const { t } = useTranslation()
  if (!url) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#EFEFEF] text-[10px] font-medium text-[#8A8A8A]">
        {t('explore.photoUnavailable')}
      </div>
    )
  }
  const isSupabase = url.includes('supabase.co/storage')
  const src = getOptimizedSupabaseImageUrl(url, 400, 70, true) ?? url
  const src300 = isSupabase ? getOptimizedSupabaseImageUrl(url, 300, 70, true) : null
  return (
    <img
      src={src}
      srcSet={src300 ? `${src300} 300w, ${src} 400w` : undefined}
      sizes={sizes}
      alt={alt}
      className="absolute inset-0 h-full w-full object-cover object-center"
      loading="lazy"
    />
  )
}

export function ChefCard({
  chef,
  onHover,
  isHighlighted = false,
  isOutOfRange = false,
  onMountRef,
  onChefNameClick,
  forceMobileStyle = false,
  compact = false,
  breakOutOfIframe = false,
  horizontal = false,
  onViewProfile,
}: ChefCardProps) {
  const navigateToProfile = useProfileNavigation(breakOutOfIframe)
  const { t, locale } = useTranslation()
  const displayedCuisine =
    (locale === 'en' ? chef.cuisineTypeEn || chef.cuisineType : chef.cuisineType || chef.cuisineTypeEn) ||
    t('explore.signatureCuisine')
  const priceLabel =
    typeof chef.minPrice === 'number' && Number.isFinite(chef.minPrice)
      ? `${t('explore.from')} ${formatPrice(chef.minPrice)}${locale === 'en' ? '/guest' : '/pers'}`
      : formatPrice(chef.minPrice)
  const guestsLabel = formatGuestsRange(chef.minGuests, chef.maxGuests, locale)
  const infoHref = chef.infoLinkXx
  const canOpenProfile = typeof onViewProfile === 'function' || (typeof infoHref === 'string' && infoHref.trim().length > 0)
  const openProfile = (source: string) => {
    trackEvent('profile_view', { chef_id: chef.id, chef_slug: chef.slug, source })
    if (onViewProfile) {
      onViewProfile(chef)
      return
    }
    if (infoHref) navigateToProfile(infoHref)
  }
  const heroImage = chef.heroImage || chef.image
  const avatarImage = chef.avatarImage || chef.image || chef.heroImage
  const displayChefName = formatChefNameWithPrefix(chef.name)

  const shellClass = isHighlighted
    ? 'border-[#FBCF03] shadow-[0_0_0_2px_#FBCF03,0_6px_20px_rgba(251,207,3,0.16)]'
    : 'border-[#E8E6E1] shadow-[0_1px_6px_rgba(0,0,0,0.06)]'

  const outOfRangeClass = isOutOfRange ? 'opacity-[0.72] saturate-[0.65]' : ''

  if (horizontal) {
    return (
      <article
        ref={(element) => onMountRef?.(chef.id, element)}
        className={`group relative flex overflow-hidden rounded-[18px] border bg-white transition ${outOfRangeClass} ${shellClass}`}
        onMouseEnter={() => onHover?.(chef.id)}
        onMouseLeave={() => onHover?.(null)}
      >
        <div className="relative w-[112px] shrink-0 overflow-hidden sm:w-[132px]">
          <div className="absolute inset-0">
            <DishImage url={heroImage} alt={displayChefName} sizes="132px" />
          </div>
          {isOutOfRange && (
            <div className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              {t('explore.outOfRange')}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 px-3.5 py-3.5">
          <div className="min-w-0">
            {isHighlighted && (
              <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#FBCF03] px-2 py-0.5 text-[10px] font-semibold text-[#1C1C1C]">
                {t('explore.selectedOnMap')}
              </span>
            )}
            <div className="flex items-start gap-2">
              <div className="mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white bg-[#F3F3F3] shadow-sm">
                {avatarImage ? (
                  <img
                    src={getOptimizedSupabaseImageUrl(avatarImage, 120, 75, true) ?? avatarImage}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-[#727272]">
                    {displayChefName.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onChefNameClick?.(chef.id)
                  }}
                  className="block truncate text-left text-[15px] font-semibold leading-tight text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBCF03]"
                >
                  {displayChefName}
                </button>
                <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-medium text-[#4E4E4E]">
                  {displayedCuisine}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[15px] font-semibold text-[#111111]">{priceLabel}</p>
              <p className="mt-0.5 text-[12px] text-[#7A7A7A]">{guestsLabel}</p>
            </div>
            {canOpenProfile ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  openProfile('list')
                }}
                className="shrink-0 rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-4 py-2 text-xs font-semibold text-[#1C1C1C] shadow-[0_4px_10px_rgba(251,207,3,0.30)] transition hover:brightness-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBCF03]"
              >
                {t('explore.viewProfile')}
              </button>
            ) : null}
          </div>
        </div>
      </article>
    )
  }

  // Même design mobile/desktop (densité de la carte mobile, cadre fermé haut + bas).
  void forceMobileStyle
  return (
    <article
      ref={(element) => onMountRef?.(chef.id, element)}
      className={`group relative overflow-hidden rounded-[18px] border bg-white transition ${outOfRangeClass} ${shellClass}`}
      onMouseEnter={() => onHover?.(chef.id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className="relative w-full">
        <div className="relative aspect-square w-full overflow-hidden rounded-t-[17px] bg-[#EFEFEF]">
          <DishImage url={heroImage} alt={displayChefName} sizes="(max-width: 768px) 50vw, 280px" />
          {isOutOfRange && (
            <div className="absolute left-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              {t('explore.outOfRange')}
            </div>
          )}
        </div>
        <div
          className={`absolute left-3 z-10 overflow-hidden rounded-full border-2 border-white bg-[#F3F3F3] shadow-[0_3px_8px_rgba(0,0,0,0.12)] ${
            compact ? 'bottom-[-12px] h-9 w-9' : 'bottom-[-16px] h-11 w-11'
          }`}
        >
          {avatarImage ? (
            <img
              src={getOptimizedSupabaseImageUrl(avatarImage, 160, 75, true) ?? avatarImage}
              alt=""
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[#727272]">
              {displayChefName.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
      </div>

      <div className={`rounded-b-[17px] bg-white px-3.5 ${compact ? 'pb-3 pt-4' : 'pb-3.5 pt-5'}`}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onChefNameClick?.(chef.id)
            }}
            className={`truncate pr-2 text-left font-semibold leading-tight text-[#111111] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBCF03] ${
              compact ? 'text-sm' : 'text-base'
            }`}
          >
            {displayChefName}
          </button>
          {canOpenProfile ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                openProfile('list')
              }}
              className="shrink-0 rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-3 py-1.5 text-xs font-semibold text-[#1C1C1C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBCF03]"
            >
              {t('explore.viewProfile')}
            </button>
          ) : null}
        </div>
        <div className={`flex items-center gap-1.5 ${compact ? 'mt-1.5' : 'mt-2'}`}>
          <span className="inline-flex max-w-full truncate rounded-full bg-[#F4F4F4] px-2 py-1 text-xs font-medium text-[#4E4E4E]">
            {displayedCuisine}
          </span>
        </div>
        <p className={`truncate text-sm font-semibold text-[#1F1F1F] ${compact ? 'mt-1' : 'mt-1.5'}`}>
          {priceLabel}
        </p>
        <p className={`text-sm text-[#6B7280] ${compact ? 'mt-1' : 'mt-1.5'}`}>{guestsLabel}</p>
      </div>
    </article>
  )
}
