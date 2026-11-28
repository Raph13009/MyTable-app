'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation } from '@/hooks/useTranslation'
import { trackEvent } from '@/lib/analytics/track'
import {
  ChefProfilePayload,
  fetchChefProfile,
  galleryUrls,
  resolvePortrait,
} from '@/lib/chefProfile'
import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'
import { ExploreChef } from './types'
import { FramedPhoto } from './FramedPhoto'

interface ChefProfilePanelProps {
  chef: ExploreChef
  variant: 'drawer' | 'sheet'
  onClose: () => void
  /** Extra top inset so the sheet sits below a floating search/lang overlay. Mobile sheet only. */
  sitBelowOverlay?: boolean
}

function firstNameOf(name: string): string {
  return (name || '').trim().split(/\s+/)[0] || ''
}

function formatPrice(price: number | null, locale: string): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return locale === 'en' ? `From ${Math.round(price)}€` : `À partir de ${Math.round(price)}€`
}

function formatMinGuests(minGuests: number | null, locale: string): string | null {
  if (typeof minGuests !== 'number' || !Number.isFinite(minGuests)) return null
  return locale === 'en' ? `From ${minGuests} guests` : `À partir de ${minGuests} convives`
}

function formatMenuPrice(price: number | null, locale: string): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return locale === 'en' ? `${Math.round(price)}€ / guest` : `${Math.round(price)}€ / pers.`
}

export function ChefProfilePanel({ chef, variant, onClose, sitBelowOverlay = false }: ChefProfilePanelProps) {
  const router = useRouter()
  const { t, locale } = useTranslation()
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const [profile, setProfile] = useState<ChefProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [contactLoading, setContactLoading] = useState(false)
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null)
  const swipeAxis = useRef<'x' | 'y' | null>(null)

  const firstName = firstNameOf(chef.name) || t('explore.fallbackChefName')
  const displayName = firstNameOf(chef.name) ? `Chef ${firstName}` : t('explore.fallbackChefName')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    setActiveImage(0)
    setLightboxOpen(false)
    setProfile(null)
    fetchChefProfile(chef.slug)
      .then((data) => {
        if (cancelled) return
        setProfile(data)
        setLoading(false)
        trackEvent('chef_profile_opened', { chef_id: data.id, chef_slug: data.slug, source: variant })
      })
      .catch(() => {
        if (cancelled) return
        setError(true)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [chef.slug, variant])

  const cuisine =
    (locale === 'en' ? chef.cuisineTypeEn || chef.cuisineType : chef.cuisineType || chef.cuisineTypeEn) ||
    t('explore.signatureCuisine')
  const images = useMemo(() => {
    if (profile) {
      const urls = galleryUrls(profile)
      if (urls.length > 0) return urls
    }
    if (chef.heroImage) return [chef.heroImage]
    if (chef.image) return [chef.image]
    return []
  }, [profile, chef.heroImage, chef.image])
  const portrait = profile ? resolvePortrait(profile, locale) : null
  const priceLabel = formatPrice(profile?.minPrice ?? chef.minPrice, locale)
  const guestsLabel = formatMinGuests(profile?.minGuests ?? chef.minGuests, locale)
  const menus = profile?.menus ?? []
  const hero = images[activeImage] || chef.heroImage || chef.image
  const thumbnails = images.slice(0, 4)
  const avatarUrl = profile?.profilePicture || chef.avatarImage || chef.image
  const isSheet = variant === 'sheet'
  const imageCount = images.length

  useEffect(() => {
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxOpen) {
          setLightboxOpen(false)
          return
        }
        onClose()
      }
      if (!lightboxOpen || imageCount < 2) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setActiveImage((index) => (index + 1) % imageCount)
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setActiveImage((index) => (index - 1 + imageCount) % imageCount)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, lightboxOpen, imageCount])

  const handleContact = () => {
    if (contactLoading) return
    setContactLoading(true)
    trackEvent('chef_profile_contact_clicked', {
      chef_id: chef.id,
      chef_slug: chef.slug,
      source: variant,
    })
    router.push(`/book/${chef.slug}`)
  }

  const goToSwipeImage = (deltaX: number) => {
    if (images.length < 2 || Math.abs(deltaX) < 32) return
    setActiveImage((index) => (index + (deltaX < 0 ? 1 : -1) + images.length) % images.length)
  }

  const handleClose = () => {
    trackEvent('chef_profile_closed', { chef_id: chef.id, chef_slug: chef.slug, source: variant })
    onClose()
  }

  const openLightbox = (index: number) => {
    if (!images[index]) return
    setActiveImage(index)
    setLightboxOpen(true)
  }

  const shellClass = isSheet
    ? `pointer-events-auto absolute inset-x-0 bottom-0 z-50 flex flex-col rounded-t-[24px] bg-transparent shadow-[0_-10px_28px_rgba(0,0,0,0.16)] ${
        sitBelowOverlay ? 'top-[4.25rem]' : 'top-[3dvh]'
      }`
    : 'pointer-events-auto absolute inset-y-0 right-0 z-40 flex h-full w-[min(560px,100%)] flex-col overflow-hidden border-l border-[#EAEAEA] bg-white shadow-[-18px_0_40px_rgba(0,0,0,0.08)] lg:w-[min(560px,48vw)]'

  const closeButton = (
    <button
      ref={closeButtonRef}
      type="button"
      onClick={handleClose}
      className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[#111111] shadow-[0_4px_14px_rgba(0,0,0,0.16)]"
      aria-label={t('common.close')}
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
      </svg>
    </button>
  )

  const goodToKnowItems = [
    { key: 'ingredients', icon: IconIngredients },
    { key: 'service', icon: IconService },
    { key: 'kitchen', icon: IconKitchen },
    { key: 'allergies', icon: IconAllergies },
    { key: 'payment', icon: IconPayment },
    { key: 'cancellation', icon: IconCancel },
  ] as const

  return (
    <aside
      className={shellClass}
      role="dialog"
      aria-modal="true"
      aria-labelledby="chef-profile-title"
    >
      <div
        className={
          isSheet
            ? 'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-t-[24px] bg-white'
            : 'flex h-full min-h-0 flex-1 flex-col overflow-hidden'
        }
      >
        {isSheet && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center pt-3" aria-hidden>
            <div className="h-1 w-12 rounded-full bg-white/85 shadow-[0_1px_3px_rgba(0,0,0,0.28)]" />
          </div>
        )}

        <div className="sticky top-0 z-30 flex items-center justify-between bg-gradient-to-b from-white via-white/95 to-transparent px-4 pb-3 pt-3.5">
          {closeButton}
          <p className="pr-2 text-[12px] font-medium text-[#6B7280]">{displayName}</p>
        </div>

        <div className="explore-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div
            className={`relative w-full select-none touch-pan-y bg-white px-5 ${images.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
            onDragStart={(event) => event.preventDefault()}
            onPointerDown={(event) => {
              if (images.length < 2) return
              if ((event.target as HTMLElement).closest('button')) return
              swipeOrigin.current = { x: event.clientX, y: event.clientY }
              swipeAxis.current = null
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              if (!swipeOrigin.current) return
              const dx = event.clientX - swipeOrigin.current.x
              const dy = event.clientY - swipeOrigin.current.y
              if (!swipeAxis.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
                swipeAxis.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
              }
            }}
            onPointerUp={(event) => {
              if (!swipeOrigin.current) return
              const dx = event.clientX - swipeOrigin.current.x
              const axis = swipeAxis.current
              swipeOrigin.current = null
              swipeAxis.current = null
              if (axis === 'y') return
              goToSwipeImage(dx)
            }}
            onPointerCancel={() => {
              swipeOrigin.current = null
              swipeAxis.current = null
            }}
          >
            <button
              type="button"
              onClick={() => openLightbox(activeImage)}
              className={`relative mx-auto flex w-full items-center justify-center overflow-hidden rounded-[20px] bg-[#F7F7F7] ${
                isSheet ? 'h-[min(42dvh,360px)]' : 'h-[min(38vh,340px)]'
              }`}
              aria-label={t('explore.profile.enlargePhoto')}
              disabled={!hero}
            >
              {hero ? (
                <FramedPhoto src={hero} alt={displayName} width={960} quality={78} variant="hero" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm text-[#8A8A8A]">
                  {t('explore.photoUnavailable')}
                </div>
              )}
            </button>

            {thumbnails.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {thumbnails.map((url, index) => (
                  <button
                    key={`${url}-thumb`}
                    type="button"
                    onClick={() => openLightbox(index)}
                    className={`relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-[#F4F4F4] ${
                      index === activeImage ? 'ring-2 ring-[#FBCF03]' : 'ring-1 ring-[#EAEAEA]'
                    }`}
                    aria-label={`${t('explore.profile.gallery')} ${index + 1}`}
                    aria-current={index === activeImage}
                  >
                    <FramedPhoto src={url} alt="" width={240} quality={70} variant="thumb" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`bg-white px-5 ${isSheet ? 'pb-10' : 'pb-8'} pt-5`}>
            <div className="flex items-start gap-4">
              <div className="relative shrink-0">
                <div className="h-20 w-20 overflow-hidden rounded-full border-[3px] border-white bg-[#F0F0F0] shadow-[0_8px_20px_rgba(0,0,0,0.12)]">
                  {avatarUrl ? (
                    <img
                      src={getOptimizedSupabaseImageUrl(avatarUrl, 200, 75, true) ?? avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-semibold text-[#727272]">
                      {firstName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
              <div className="min-w-0 flex-1 pt-1">
                <h2 id="chef-profile-title" className="text-[26px] font-semibold leading-tight text-[#111111]">
                  {displayName}
                </h2>
                <p className="mt-1.5 flex items-center gap-1.5 text-[14px] text-[#5F5F5F]">
                  <CuisineIcon />
                  <span className="truncate">{cuisine}</span>
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[12px] font-medium text-[#2B2B2B]">
                  <VerifiedIcon />
                  {t('explore.profile.verified')}
                </p>
              </div>
            </div>

            {(priceLabel || guestsLabel) && (
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {priceLabel && (
                  <div className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8A8A8A]">
                      {t('explore.profile.priceLabel')}
                    </p>
                    <p className="mt-1 text-[18px] font-semibold text-[#111111]">{priceLabel}</p>
                  </div>
                )}
                {guestsLabel && (
                  <div className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8A8A8A]">
                      {t('explore.profile.guestsLabel')}
                    </p>
                    <p className="mt-1 text-[18px] font-semibold text-[#111111]">{guestsLabel}</p>
                  </div>
                )}
              </div>
            )}

            {loading && <p className="mt-6 text-sm text-[#6B7280]">{t('explore.profile.loading')}</p>}
            {error && <p className="mt-6 text-sm text-[#B42318]">{t('explore.profile.loadError')}</p>}

            {!loading && portrait && (
              <section className="mt-8">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#6B7280]">
                  {t('explore.profile.portrait')}
                </h3>
                <div className="mt-3 flex gap-3">
                  {avatarUrl && (
                    <div className="hidden h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#F0F0F0] sm:block">
                      <img
                        src={getOptimizedSupabaseImageUrl(avatarUrl, 160, 75, true) ?? avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#2B2B2B]">{portrait}</p>
                </div>
              </section>
            )}

            {!loading && menus.length > 0 && (
              <section className="mt-8">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#6B7280]">
                  {t('explore.profile.menus')}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280]">{t('explore.profile.menusDisclaimer')}</p>
                <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
                  {menus.map((menu, index) => {
                    const cover = images[index % Math.max(images.length, 1)] || null
                    return (
                      <article
                        key={menu.id}
                        className="w-[min(78%,280px)] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA]"
                      >
                        {cover && (
                          <div className="h-28 w-full overflow-hidden bg-[#F0F0F0]">
                            <FramedPhoto src={cover} alt="" width={420} quality={70} variant="thumb" />
                          </div>
                        )}
                        <div className="px-4 py-3">
                          <div className="flex items-start justify-between gap-3">
                            <h4 className="text-[15px] font-semibold text-[#111111]">{menu.name}</h4>
                            {formatMenuPrice(menu.price, locale) && (
                              <p className="shrink-0 text-[13px] font-semibold text-[#111111]">
                                {formatMenuPrice(menu.price, locale)}
                              </p>
                            )}
                          </div>
                          {menu.description && (
                            <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-[#5F5F5F]">
                              {menu.description}
                            </p>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            )}

            {!loading && (
              <section className="mt-8">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#6B7280]">
                  {t('explore.profile.goodToKnow')}
                </h3>
                <ul className="mt-4 space-y-3">
                  {goodToKnowItems.map(({ key, icon: Icon }) => (
                    <li key={key} className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F7F7] text-[#111111]">
                        <Icon />
                      </span>
                      <p className="text-[14px] leading-relaxed text-[#2B2B2B]">
                        {t(`explore.profile.goodToKnowItems.${key}`)}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-[#EAEAEA] bg-white px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={handleContact}
            disabled={contactLoading}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] text-[15px] font-semibold text-[#1C1C1C] shadow-[0_6px_16px_rgba(251,207,3,0.35)] transition hover:brightness-[1.03] disabled:opacity-70"
          >
            {contactLoading ? t('common.loading') : t('explore.profile.contactNamed', { name: firstName })}
          </button>
          <p className="mt-2 text-center text-[12px] leading-snug text-[#6B7280]">
            {t('explore.profile.reassurance')}
          </p>
        </div>
      </div>

      {lightboxOpen && hero && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('explore.profile.enlargePhoto')}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#111111]"
            aria-label={t('common.close')}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
          <img
            src={getOptimizedSupabaseImageUrl(images[activeImage] || hero, 1400, 80) ?? images[activeImage] ?? hero}
            alt={displayName}
            className="max-h-[88dvh] max-w-full rounded-2xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </aside>
  )
}

function CuisineIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 21h16" strokeLinecap="round" />
      <path d="M8 21V9M12 21V3M16 21v-8" strokeLinecap="round" />
    </svg>
  )
}

function VerifiedIcon() {
  return (
    <svg className="h-3.5 w-3.5 text-[#34C759]" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2l2.4 2.1 3.2-.4.9 3.1 2.9 1.5-1.5 2.9.4 3.2-3.1.9L16 18.8 12 22l-4-3.2-3.1-.9.4-3.2L2.8 11.8l2.9-1.5.9-3.1 3.2.4L12 2z" />
      <path d="M8.5 12.2l2.2 2.2 4.8-4.8" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function IconIngredients() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3c4 3 7 6.5 7 11a7 7 0 11-14 0c0-4.5 3-8 7-11z" strokeLinejoin="round" />
    </svg>
  )
}

function IconService() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 14h16v3a3 3 0 01-3 3H7a3 3 0 01-3-3v-3z" />
      <path d="M6 14V9a6 6 0 0112 0v5" strokeLinecap="round" />
    </svg>
  )
}

function IconKitchen() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h16M7 20V10h10v10M9 10V6a3 3 0 016 0v4" strokeLinecap="round" />
    </svg>
  )
}

function IconAllergies() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3l9 16H3L12 3z" strokeLinejoin="round" />
      <path d="M12 10v4M12 17h.01" strokeLinecap="round" />
    </svg>
  )
}

function IconPayment() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
    </svg>
  )
}

function IconCancel() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" strokeLinecap="round" />
    </svg>
  )
}
