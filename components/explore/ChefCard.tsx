'use client'

import { useEffect, useState } from 'react'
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
  const [isDarkBackground, setIsDarkBackground] = useState(false)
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
  const mobileHeroImage = chef.heroImage || chef.image
  const mobileAvatarImage = chef.avatarImage || chef.image || chef.heroImage
  const displayChefName = formatChefNameWithPrefix(chef.name)

  useEffect(() => {
    let cancelled = false

    if (!chef.image) {
      setIsDarkBackground(false)
      return
    }

    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.referrerPolicy = 'no-referrer'
    image.src = getOptimizedSupabaseImageUrl(chef.image, 400) ?? chef.image

    image.onload = () => {
      if (cancelled) return
      try {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return
        const width = 96
        const height = 96
        canvas.width = width
        canvas.height = height
        ctx.drawImage(image, 0, 0, width, height)
        const sampleHeight = Math.floor(height * 0.42)
        const sampleY = height - sampleHeight
        const pixels = ctx.getImageData(0, sampleY, width, sampleHeight).data
        let luminanceSum = 0
        let count = 0
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i] / 255
          const g = pixels[i + 1] / 255
          const b = pixels[i + 2] / 255
          luminanceSum += 0.2126 * r + 0.7152 * g + 0.0722 * b
          count += 1
        }
        const avgLuminance = count > 0 ? luminanceSum / count : 1
        setIsDarkBackground(avgLuminance < 0.36)
      } catch {
        setIsDarkBackground(false)
      }
    }

    image.onerror = () => {
      if (!cancelled) setIsDarkBackground(false)
    }

    return () => {
      cancelled = true
    }
  }, [chef.image])

  if (horizontal) {
    const heroSrc = mobileHeroImage
      ? (getOptimizedSupabaseImageUrl(mobileHeroImage, 400, 70, true) ?? mobileHeroImage)
      : null

    return (
      <article
        ref={(element) => onMountRef?.(chef.id, element)}
        className={`group relative flex overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
          isOutOfRange ? 'opacity-[0.72] saturate-[0.65]' : ''
        } ${
          isHighlighted
            ? 'border-[#FBCF03] shadow-[0_0_0_2px_#FBCF03,0_6px_24px_rgba(251,207,3,0.18)] bg-[#FFFDF0]'
            : 'border-[#EAEAEA] shadow-[0_1px_6px_rgba(0,0,0,0.05)] hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.10)]'
        }`}
        onMouseEnter={() => onHover?.(chef.id)}
        onMouseLeave={() => onHover?.(null)}
      >
        <div className="relative w-[120px] shrink-0 overflow-hidden sm:w-[148px]">
          {heroSrc ? (
            <img
              src={heroSrc}
              alt={displayChefName}
              className="absolute inset-0 h-full w-full object-cover object-center"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F0F0F0] text-[10px] font-medium text-[#8A8A8A]">
              {t('explore.photoUnavailable')}
            </div>
          )}
          {isOutOfRange && (
            <div className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              {t('explore.outOfRange')}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {isHighlighted && (
                <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#FBCF03] px-2 py-0.5 text-[10px] font-semibold text-[#1C1C1C]">
                  <svg width="9" height="11" viewBox="0 0 9 11" fill="none" className="shrink-0" aria-hidden>
                    <path d="M4.5 0C2.01 0 0 2.01 0 4.5C0 7.88 4.5 11 4.5 11C4.5 11 9 7.88 9 4.5C9 2.01 6.99 0 4.5 0ZM4.5 6C3.67 6 3 5.33 3 4.5C3 3.67 3.67 3 4.5 3C5.33 3 6 3.67 6 4.5C6 5.33 5.33 6 4.5 6Z" fill="#1C1C1C"/>
                  </svg>
                  {t('explore.selectedOnMap')}
                </span>
              )}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onChefNameClick?.(chef.id)
                }}
                className="block truncate text-left text-[15px] font-semibold leading-tight text-[#111111] hover:underline"
              >
                {displayChefName}
              </button>
              <span className="mt-1 inline-flex max-w-full truncate rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-medium text-[#4E4E4E]">
                {displayedCuisine}
              </span>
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
                className="shrink-0 rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-4 py-2 text-xs font-semibold text-[#1C1C1C] shadow-[0_4px_10px_rgba(251,207,3,0.30)] transition hover:brightness-[1.03]"
              >
                {t('explore.viewProfile')}
              </button>
            ) : null}
          </div>
        </div>
      </article>
    )
  }

  return (
    <article
      ref={(element) => onMountRef?.(chef.id, element)}
      className={
        forceMobileStyle
          ? `group relative overflow-hidden rounded-xl border bg-white shadow-sm transition ${
              isOutOfRange ? 'opacity-[0.72] saturate-[0.65]' : ''
            } ${
              isHighlighted
                ? 'border-[#D4D4D4] ring-1 ring-[#DADADA] shadow-[0_10px_24px_rgba(0,0,0,0.14)]'
                : 'border-[#ECECEC] shadow-[0_1px_6px_rgba(0,0,0,0.06)]'
            }`
          : `group relative overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm ${
              isOutOfRange ? 'opacity-[0.72] saturate-[0.65]' : ''
            } ${
              isHighlighted
                ? 'ring-1 ring-[#DADADA] md:border-[#D4D4D4] md:shadow-[0_10px_24px_rgba(0,0,0,0.14)]'
                : 'md:border-[#ECECEC] md:shadow-[0_1px_6px_rgba(0,0,0,0.06)]'
            } md:aspect-square md:rounded-[24px] md:bg-[#EDEDED] md:transition md:hover:-translate-y-0.5 md:hover:shadow-[0_6px_18px_rgba(0,0,0,0.10)]`
      }
      onMouseEnter={() => onHover?.(chef.id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className={forceMobileStyle ? '' : 'md:hidden'}>
        <div className="relative w-full">
          <div
            className="relative w-full overflow-hidden rounded-t-xl bg-[#EFEFEF] aspect-square"
          >
            {mobileHeroImage ? (
              (() => {
                const isSupabase = mobileHeroImage.includes('supabase.co/storage')
                const src = getOptimizedSupabaseImageUrl(mobileHeroImage, 400, 70, true) ?? mobileHeroImage
                const src300 = isSupabase ? getOptimizedSupabaseImageUrl(mobileHeroImage, 300, 70, true) : null
                return (
                  <img
                    src={src}
                    srcSet={src300 ? `${src300} 300w, ${src} 400w` : undefined}
                    sizes="(max-width: 768px) 300px, 400px"
                    alt={displayChefName}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                    loading="lazy"
                  />
                )
              })()
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-[#8A8A8A]">
                {t('explore.photoUnavailable')}
              </div>
            )}
          </div>
          <div
            className={`absolute left-3 z-10 overflow-hidden rounded-full border border-white/90 bg-[#F3F3F3] shadow-[0_3px_8px_rgba(0,0,0,0.12)] ${
              compact ? 'bottom-[-12px] h-9 w-9' : 'bottom-[-16px] h-11 w-11'
            }`}
          >
            {mobileAvatarImage ? (
              (() => {
                const isSupabase = mobileAvatarImage.includes('supabase.co/storage')
                const src = getOptimizedSupabaseImageUrl(mobileAvatarImage, 400) ?? mobileAvatarImage
                const src300 = isSupabase ? getOptimizedSupabaseImageUrl(mobileAvatarImage, 300) : null
                return (
                  <img
                    src={src}
                    srcSet={src300 ? `${src300} 300w, ${src} 400w` : undefined}
                    sizes="(max-width: 768px) 36px, 44px"
                    alt={displayChefName}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )
              })()
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-[#727272]">
                {displayChefName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
        </div>
        <div className="rounded-b-xl bg-white px-3.5 pb-3 pt-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onChefNameClick?.(chef.id)
              }}
              className={`truncate pr-2 text-left font-semibold leading-tight text-[#111111] hover:underline ${compact ? 'text-sm' : 'text-base'}`}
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
                className="shrink-0 rounded-full bg-[#FBCF03] px-3 py-1.5 text-xs font-semibold text-[#1C1C1C]"
              >
                {t('explore.viewProfile')}
              </button>
            ) : null}
          </div>
          <div className={`flex items-center gap-1.5 ${compact ? 'mt-1.5' : 'mt-2'}`}>
            <span className="inline-flex max-w-full truncate rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-[#4E4E4E]">
              {displayedCuisine}
            </span>
            {isOutOfRange && (
              <span className="ml-1.5 inline-flex rounded-full border border-[#E0E0E0] bg-[#F3F3F3] px-2 py-0.5 text-[10px] font-semibold text-[#6A6A6A]">
                {t('explore.outOfRange')}
              </span>
            )}
          </div>
          <p className={`truncate text-sm font-semibold text-[#1F1F1F] ${compact ? 'mt-1' : 'mt-1.5'}`}>
            {priceLabel}
          </p>
          <div className={`flex items-end gap-2 ${compact ? 'mt-1' : 'mt-1.5'}`}>
            <p className="text-sm text-gray-500">{guestsLabel}</p>
          </div>
        </div>
      </div>

      <div className={forceMobileStyle ? 'hidden' : 'relative hidden h-full w-full overflow-hidden md:block'}>
        {chef.image ? (
          (() => {
            const isSupabase = chef.image.includes('supabase.co/storage')
            const src = getOptimizedSupabaseImageUrl(chef.image, 400, 70, true) ?? chef.image
            const src300 = isSupabase ? getOptimizedSupabaseImageUrl(chef.image, 300, 70, true) : null
            return (
              <img
                src={src}
                srcSet={src300 ? `${src300} 300w, ${src} 400w` : undefined}
                sizes="(max-width: 768px) 300px, 400px"
                alt={displayChefName}
                className="absolute inset-0 h-full w-full object-cover object-center"
                loading="lazy"
              />
            )
          })()
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-[#8A8A8A]">
            {t('explore.photoUnavailable')}
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-transparent" />
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[42%] ${
            isDarkBackground ? 'bg-gradient-to-t from-white/34 via-white/16 to-transparent' : 'bg-gradient-to-t from-white/26 via-white/12 to-transparent'
          }`}
        />
        {isDarkBackground && (
          <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 h-[33%] rounded-[18px] bg-[radial-gradient(circle_at_50%_60%,rgba(255,255,255,0.15)_0%,rgba(255,255,255,0)_72%)]" />
        )}
        {isOutOfRange && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-white/80 bg-black/55 px-2.5 py-1 text-[10px] font-semibold tracking-[0.03em] text-white backdrop-blur">
            {t('explore.outOfRange')}
          </div>
        )}
        <div
          className={`absolute inset-x-2.5 bottom-2.5 rounded-[18px] border px-3.5 pb-2.5 pt-2.5 backdrop-blur-[22px] ${
            isDarkBackground
              ? 'border-white/78 bg-white/55 [filter:brightness(1.1)_contrast(1.05)_saturate(1.02)]'
              : 'border-white/70 bg-white/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              className={`truncate text-[15px] leading-tight text-[#0F0F0F] ${
                isDarkBackground ? 'font-bold [text-shadow:0_1px_2px_rgba(255,255,255,0.25)]' : 'font-semibold [text-shadow:0_1px_0_rgba(255,255,255,0.35)]'
              }`}
            >
              {displayChefName}
            </h3>
            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#34C759] text-[10px] font-bold text-white">
              ✓
            </span>
          </div>
          <p
            className={`mt-0.5 truncate text-[11px] leading-tight text-[#2F2F2F] ${
              isDarkBackground ? '[text-shadow:0_1px_2px_rgba(255,255,255,0.22)]' : '[text-shadow:0_1px_0_rgba(255,255,255,0.28)]'
            }`}
          >
            {displayedCuisine}
          </p>

          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.07em] text-[#555555]">{t('explore.from')}</p>
              <p className="text-[16px] font-semibold leading-tight text-[#111111]">{formatPrice(chef.minPrice)}</p>
              <p className="mt-0.5 text-[11px] text-[#555555]">{guestsLabel}</p>
            </div>
            {canOpenProfile ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  openProfile('map')
                }}
                className="inline-flex items-center rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-4 py-2 text-xs font-semibold text-[#1C1C1C] shadow-[0_6px_14px_rgba(251,207,3,0.35)] transition hover:brightness-[1.02]"
              >
                {t('explore.viewProfile')}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}
