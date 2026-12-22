'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslation } from '@/hooks/useTranslation'
import { trackEvent } from '@/lib/analytics/track'
import {
  ChefProfileMenu,
  ChefProfilePayload,
  fetchChefProfile,
  galleryUrls,
  resolvePortrait,
} from '@/lib/chefProfile'
import { categoryLabel, resolveLocalizedText } from '@/lib/menuDetails'
import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'
import { ExploreChef } from './types'
import { FramedPhoto } from './FramedPhoto'
import {
  buildBookHrefWithEventBrief,
  type ExploreEventBrief,
} from '@/lib/exploreEventBrief'

interface ChefProfilePanelProps {
  chef: ExploreChef
  /** drawer = overlay map (left). pane = fills list column. sheet = mobile. */
  variant: 'drawer' | 'pane' | 'sheet'
  onClose: () => void
  sitBelowOverlay?: boolean
  eventBrief?: ExploreEventBrief | null
}

type MenuCourse = { label: string; body: string }

function firstNameOf(name: string): string {
  return (name || '').trim().split(/\s+/)[0] || ''
}

function cuisinePastilles(cuisine: string | null): string[] {
  if (!cuisine) return []
  return cuisine
    .split(/[,/·|]/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Prefer structured Entrées/Plat/Dessert blocks when present in free description (#24). */
function parseMenuCourses(description: string | null, locale: string): MenuCourse[] {
  if (!description?.trim()) return []
  const text = description.trim()
  const labels =
    locale === 'en'
      ? [
          { key: 'starters', re: /(?:^|\n)\s*(?:starters?|entr(?:ée|ee)s?)\s*[:：\-–]?\s*/i },
          { key: 'main', re: /(?:^|\n)\s*(?:mains?|plat(?:s)?)\s*[:：\-–]?\s*/i },
          { key: 'dessert', re: /(?:^|\n)\s*(?:desserts?)\s*[:：\-–]?\s*/i },
        ]
      : [
          { key: 'starters', re: /(?:^|\n)\s*(?:entr(?:ée|ee)s?)\s*[:：\-–]?\s*/i },
          { key: 'main', re: /(?:^|\n)\s*(?:plats?)\s*[:：\-–]?\s*/i },
          { key: 'dessert', re: /(?:^|\n)\s*(?:desserts?)\s*[:：\-–]?\s*/i },
        ]

  const hits: Array<{ key: string; index: number; length: number }> = []
  for (const label of labels) {
    const match = label.re.exec(text)
    if (match) hits.push({ key: label.key, index: match.index, length: match[0].length })
  }
  if (hits.length < 2) return []

  hits.sort((a, b) => a.index - b.index)
  const titleByKey: Record<string, string> =
    locale === 'en'
      ? { starters: 'Starters', main: 'Main', dessert: 'Dessert' }
      : { starters: 'Entrées', main: 'Plat', dessert: 'Dessert' }

  return hits
    .map((hit, i) => {
      const start = hit.index + hit.length
      const end = i + 1 < hits.length ? hits[i + 1].index : text.length
      const body = text.slice(start, end).trim().replace(/^[\n\-–•]+/, '').trim()
      if (!body) return null
      return { label: titleByKey[hit.key] || hit.key, body }
    })
    .filter((item): item is MenuCourse => !!item)
}

function formatPricePerPerson(price: number | null, locale: string): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return locale === 'en' ? `${Math.round(price)}€ / guest` : `${Math.round(price)} €/pers.`
}

export function ChefProfilePanel({
  chef,
  variant,
  onClose,
  sitBelowOverlay = false,
  eventBrief = null,
}: ChefProfilePanelProps) {
  const router = useRouter()
  const { t, locale } = useTranslation()
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const menusTrackRef = useRef<HTMLDivElement | null>(null)
  const photosTrackRef = useRef<HTMLDivElement | null>(null)
  const thumbsColRef = useRef<HTMLDivElement | null>(null)
  const [profile, setProfile] = useState<ChefProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [activeImage, setActiveImage] = useState(0)
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [contactLoading, setContactLoading] = useState(false)
  const [menuIndex, setMenuIndex] = useState(0)
  const lightboxTouchX = useRef<number | null>(null)

  const firstName = firstNameOf(chef.name) || t('explore.fallbackChefName')
  const displayName = firstNameOf(chef.name) ? `Chef ${firstName}` : t('explore.fallbackChefName')
  const isSheet = variant === 'sheet'
  const isPane = variant === 'pane'

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    setActiveImage(0)
    setGalleryIndex(0)
    setLightboxOpen(false)
    setMenuIndex(0)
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
    photosTrackRef.current?.scrollTo({ left: 0 })
    thumbsColRef.current?.scrollTo({ top: 0 })
    return () => {
      cancelled = true
    }
  }, [chef.slug, variant])

  const cuisineRaw =
    (locale === 'en' ? chef.cuisineTypeEn || chef.cuisineType : chef.cuisineType || chef.cuisineTypeEn) || null
  const pastilles = cuisinePastilles(cuisineRaw)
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
  const minPrice = profile?.minPrice ?? chef.minPrice
  const minGuests = profile?.minGuests ?? chef.minGuests
  const menus = profile?.menus ?? []
  const avatarUrl = profile?.profilePicture || chef.avatarImage || chef.image
  const hero = images[activeImage] || null
  const imageCount = images.length
  const safeGalleryIndex = Math.min(galleryIndex, Math.max(imageCount - 1, 0))

  const handleClose = () => {
    trackEvent('chef_profile_closed', { chef_id: chef.id, chef_slug: chef.slug, source: variant })
    onClose()
  }

  const stepLightbox = (dir: -1 | 1) => {
    if (imageCount < 2) return
    setActiveImage((index) => (index + dir + imageCount) % imageCount)
  }

  useEffect(() => {
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxOpen) {
          setLightboxOpen(false)
          return
        }
        handleClose()
      }
      if (!lightboxOpen || imageCount < 2) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        stepLightbox(1)
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepLightbox(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen, imageCount, onClose, chef.id, chef.slug, variant])

  const handleContact = () => {
    if (contactLoading) return
    setContactLoading(true)
    trackEvent('chef_profile_contact_clicked', {
      chef_id: chef.id,
      chef_slug: chef.slug,
      source: variant,
    })
    router.push(buildBookHrefWithEventBrief(chef.slug || chef.id, eventBrief))
  }

  const openLightbox = (index: number) => {
    if (!images[index]) return
    setActiveImage(index)
    setLightboxOpen(true)
  }

  const goToGalleryPhoto = (index: number) => {
    const next = Math.min(Math.max(index, 0), Math.max(imageCount - 1, 0))
    setGalleryIndex(next)
    const track = photosTrackRef.current
    if (!track) return
    track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' })
  }

  const onPhotosScroll = () => {
    const track = photosTrackRef.current
    if (!track || track.clientWidth <= 0) return
    const next = Math.min(
      Math.round(track.scrollLeft / track.clientWidth),
      Math.max(imageCount - 1, 0)
    )
    setGalleryIndex(next)
    const thumb = thumbsColRef.current?.children[next] as HTMLElement | undefined
    const col = thumbsColRef.current
    if (!thumb || !col) return
    col.scrollTop = Math.max(0, thumb.offsetTop - col.clientHeight / 2 + thumb.offsetHeight / 2)
  }

  const scrollMenus = (dir: -1 | 1) => {
    const track = menusTrackRef.current
    if (!track || !track.firstElementChild) return
    const card = track.firstElementChild as HTMLElement
    const step = card.offsetWidth + 18
    track.scrollBy({ left: step * dir, behavior: 'smooth' })
  }

  const onMenusScroll = () => {
    const track = menusTrackRef.current
    if (!track || !track.firstElementChild) return
    const card = track.firstElementChild as HTMLElement
    const step = card.offsetWidth + 18
    setMenuIndex(Math.min(Math.round(track.scrollLeft / step), Math.max(menus.length - 1, 0)))
  }

  const shellClass = isSheet
    ? `pointer-events-auto absolute inset-x-0 bottom-0 z-50 flex flex-col rounded-t-[24px] bg-white shadow-[0_-10px_28px_rgba(0,0,0,0.16)] ${
        sitBelowOverlay ? 'top-[4.25rem]' : 'top-[3dvh]'
      }`
    : isPane
      ? 'pointer-events-auto relative flex h-full w-full flex-col overflow-hidden border-r border-[#E8E6E1] bg-white'
      : 'pointer-events-auto absolute inset-y-0 left-0 z-40 flex h-full w-1/2 flex-col overflow-hidden border-r border-[#E8E6E1] bg-white shadow-[18px_0_40px_rgba(26,35,50,0.08)]'

  const goodToKnowItems = [
    { key: 'ingredients', icon: IconIngredients },
    { key: 'service', icon: IconService },
    { key: 'kitchen', icon: IconKitchen },
    { key: 'allergies', icon: IconAllergies },
    { key: 'payment', icon: IconPayment },
    { key: 'cancellation', icon: IconCancel },
  ] as const

  return (
    <aside className={shellClass} role="dialog" aria-modal="true" aria-labelledby="chef-profile-title">
      <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-t-[24px] bg-white lg:rounded-none">
        {isSheet && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center pt-3" aria-hidden>
            <div className="h-1 w-12 rounded-full bg-[#D8D8D8]" />
          </div>
        )}

        <div className="sticky top-0 z-30 flex items-center justify-between bg-white/95 px-4 pb-2 pt-3.5 backdrop-blur">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E8E6E1] bg-white text-[#1A2332]"
            aria-label={t('common.close')}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
          <p className="pr-1 text-[12px] font-medium text-[#6B7280]">{displayName}</p>
        </div>

        <div className="explore-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 sm:px-5">
          {/* Héros : galerie (maquette) */}
          <section className="pt-1">
            {images.length > 0 ? (
              <>
                <div
                  className={
                    imageCount > 1
                      ? 'relative hidden sm:grid sm:grid-cols-[minmax(0,1fr)_148px] sm:items-stretch sm:gap-2'
                      : 'relative hidden sm:block'
                  }
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-[18px] bg-[#F4F4F4]">
                    <div
                      ref={photosTrackRef}
                      onScroll={onPhotosScroll}
                      className="flex h-full snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {images.map((url, index) => (
                        <button
                          key={`${url}-d-${index}`}
                          type="button"
                          onClick={() => openLightbox(index)}
                          tabIndex={index === safeGalleryIndex ? 0 : -1}
                          className="relative h-full w-full shrink-0 snap-start overflow-hidden bg-[#F4F4F4]"
                          aria-label={t('explore.profile.enlargePhoto')}
                        >
                          <FramedPhoto
                            src={url}
                            alt={index === 0 ? displayName : ''}
                            width={900}
                            quality={78}
                            variant="thumb"
                            fit="cover"
                          />
                        </button>
                      ))}
                    </div>

                    {imageCount > 1 && (
                      <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-[1] rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white">
                        {safeGalleryIndex + 1}/{imageCount}
                      </span>
                    )}

                    {imageCount > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={safeGalleryIndex <= 0}
                          onClick={(event) => {
                            event.stopPropagation()
                            goToGalleryPhoto(safeGalleryIndex - 1)
                          }}
                          className="absolute bottom-3 right-[52px] z-[2] flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-white/90 text-[#1A2332] shadow-sm disabled:opacity-35"
                          aria-label={t('explore.profile.prevPhoto')}
                        >
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          disabled={safeGalleryIndex >= imageCount - 1}
                          onClick={(event) => {
                            event.stopPropagation()
                            goToGalleryPhoto(safeGalleryIndex + 1)
                          }}
                          className="absolute bottom-3 right-3 z-[2] flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-white/90 text-[#1A2332] shadow-sm disabled:opacity-35"
                          aria-label={t('explore.profile.nextPhoto')}
                        >
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>

                  {imageCount > 1 && (
                    <div className="relative min-h-0 self-stretch">
                    <div
                      ref={thumbsColRef}
                      className="absolute inset-0 flex flex-col gap-2 overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {images.map((url, index) => {
                        const isActive = index === safeGalleryIndex
                        return (
                          <button
                            key={`${url}-thumb-${index}`}
                            type="button"
                            onClick={() => goToGalleryPhoto(index)}
                            className={`relative aspect-square w-full shrink-0 overflow-hidden rounded-[10px] bg-[#F4F4F4] transition-opacity ${
                              isActive
                                ? 'opacity-100 ring-2 ring-[#FBCF03]'
                                : 'opacity-65 hover:opacity-100'
                            }`}
                            aria-label={`${t('explore.profile.gallery')} ${index + 1}`}
                            aria-current={isActive ? 'true' : undefined}
                          >
                            <FramedPhoto
                              src={url}
                              alt=""
                              width={240}
                              quality={70}
                              variant="thumb"
                              fit="cover"
                            />
                          </button>
                        )
                      })}
                    </div>
                    </div>
                  )}
                </div>

                <div className="flex snap-x snap-mandatory gap-1.5 overflow-x-auto sm:hidden">
                  {images.map((url, index) => (
                    <button
                      key={`${url}-m-${index}`}
                      type="button"
                      onClick={() => openLightbox(index)}
                      className="relative h-[220px] w-[86%] shrink-0 snap-start overflow-hidden rounded-[12px] bg-[#F4F4F4]"
                      aria-label={`${t('explore.profile.gallery')} ${index + 1}`}
                    >
                      <FramedPhoto
                        src={url}
                        alt=""
                        width={720}
                        quality={75}
                        variant="thumb"
                        fit="cover"
                      />
                      {imageCount > 1 && (
                        <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                          {index + 1}/{imageCount}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[18px] bg-[#F7F7F7] text-sm text-[#8A8A8A]">
                {t('explore.photoUnavailable')}
              </div>
            )}
          </section>

          {/* Carte infos (maquette) — rayon / max / ville retirés (PDF) */}
          <section className="mt-4 rounded-[18px] border border-[#E8E6E1] bg-white px-5 py-5 shadow-[0_10px_30px_rgba(26,35,50,0.06)]">
            <h2 id="chef-profile-title" className="text-[28px] font-extrabold leading-tight text-[#1A2332]">
              {displayName}
            </h2>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {pastilles.map((pill) => (
                <span key={pill} className="rounded-full bg-[#FFF6D6] px-2.5 py-1 text-[12px] text-[#2B2B2B]">
                  {pill}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6D6] px-2.5 py-1 text-[12px] font-medium text-[#2B2B2B]">
                <VerifiedIcon />
                {t('explore.profile.verified')}
              </span>
            </div>

            <ul className="mt-5 grid gap-3">
              {typeof minPrice === 'number' && Number.isFinite(minPrice) && (
                <li className="flex items-center gap-3 text-[15px] text-[#2B2F36]">
                  <FactIcon>
                    <path d="M4 7h16M4 12h10M4 17h7" />
                    <circle cx="18" cy="16" r="3" />
                  </FactIcon>
                  <span>
                    {locale === 'en' ? (
                      <>
                        From <b className="text-[#1A2332]">{Math.round(minPrice)}€</b> per guest
                      </>
                    ) : (
                      <>
                        À partir de <b className="text-[#1A2332]">{Math.round(minPrice)} €</b> par personne
                      </>
                    )}
                  </span>
                </li>
              )}
              {typeof minGuests === 'number' && Number.isFinite(minGuests) && (
                <li className="flex items-center gap-3 text-[15px] text-[#2B2F36]">
                  <FactIcon>
                    <circle cx="9" cy="8" r="3" />
                    <circle cx="17" cy="9" r="2.4" />
                    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M14.5 14.6c2.6-.5 5.3.9 6 4.4" />
                  </FactIcon>
                  <span>
                    {locale === 'en' ? (
                      <>
                        From <b className="text-[#1A2332]">{minGuests}</b> guests
                      </>
                    ) : (
                      <>
                        À partir de <b className="text-[#1A2332]">{minGuests}</b> convives
                      </>
                    )}
                  </span>
                </li>
              )}
            </ul>

            <button
              type="button"
              onClick={handleContact}
              disabled={contactLoading}
              className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] text-[15px] font-bold text-[#1C1C1C] shadow-[0_6px_16px_rgba(239,181,0,0.28)] disabled:opacity-70"
            >
              {contactLoading ? t('common.loading') : t('explore.profile.contactNamed', { name: firstName })}
            </button>
            <div className="mt-3 flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-[12px] text-[#6B7280]">
              <span>
                <span className="font-bold text-[#2E9E5B]">✓ </span>
                {t('explore.profile.reassureNoPay')}
              </span>
              <span>
                <span className="font-bold text-[#2E9E5B]">✓ </span>
                {t('explore.profile.reassureQuote')}
              </span>
              <span>
                <span className="font-bold text-[#2E9E5B]">✓ </span>
                {t('explore.profile.reassureFree')}
              </span>
            </div>
            {menus.length > 0 && (
              <a
                href="#chef-profile-menus"
                className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-full border-[1.5px] border-[#1A2332] bg-white text-[14px] font-bold text-[#1A2332]"
              >
                {menus.length === 1
                  ? t('explore.profile.seeMenu')
                  : t('explore.profile.seeMenus', { count: menus.length })}
              </a>
            )}
          </section>

          {loading && <p className="mt-6 text-sm text-[#6B7280]">{t('explore.profile.loading')}</p>}
          {error && <p className="mt-6 text-sm text-[#B42318]">{t('explore.profile.loadError')}</p>}

          {/* Portrait (maquette) */}
          {!loading && (portrait || avatarUrl) && (
            <section className="mt-8 rounded-[22px] bg-[#FBFAF7] p-5 sm:p-7">
              <div className="grid gap-5 sm:grid-cols-[140px_1fr] sm:items-start">
                {avatarUrl && (
                  <div className="relative mx-auto w-full max-w-[220px] sm:mx-0 sm:max-w-none">
                    <div className="overflow-hidden rounded-[18px] bg-[#F0F0F0]" style={{ aspectRatio: '4 / 5' }}>
                      <img
                        src={getOptimizedSupabaseImageUrl(avatarUrl, 420, 78, true) ?? avatarUrl}
                        alt={displayName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-[#1A2332] shadow-[0_4px_12px_rgba(0,0,0,0.12)]">
                      {displayName}
                    </span>
                  </div>
                )}
                <div>
                  <span className="inline-block bg-[linear-gradient(transparent_46%,#FBCF06_46%,#FBCF06_86%,transparent_86%)] text-[12px] font-bold uppercase tracking-[0.08em] text-black">
                    {t('explore.profile.portrait')}
                  </span>
                  {portrait ? (
                    <p className="mt-3 whitespace-pre-line text-[15px] leading-[1.7] text-[#2B2F36]">{portrait}</p>
                  ) : null}
                </div>
              </div>
            </section>
          )}

          {/* Menus carrousel (maquette) */}
          {!loading && menus.length > 0 && (
            <section id="chef-profile-menus" className="mt-8 scroll-mt-20">
              <span className="inline-block bg-[linear-gradient(transparent_46%,#FBCF06_46%,#FBCF06_86%,transparent_86%)] text-[12px] font-bold uppercase tracking-[0.08em] text-black">
                {t('explore.profile.menusEyebrow')}
              </span>
              <div className="mt-2 flex items-end justify-between gap-3">
                <h3 className="text-[22px] font-extrabold leading-tight text-[#1A2332]">
                  {t('explore.profile.menusTitle', { name: firstName })}
                </h3>
                {menus.length > 1 && (
                  <div className="hidden shrink-0 gap-2 sm:flex">
                    <button
                      type="button"
                      onClick={() => scrollMenus(-1)}
                      className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-full border border-[#E8E6E1] bg-white text-[#1A2332]"
                      aria-label={t('common.previous')}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollMenus(1)}
                      className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-full border border-[#E8E6E1] bg-white text-[#1A2332]"
                      aria-label={t('common.next')}
                    >
                      →
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-3 flex gap-2.5 rounded-[12px] border border-[#F0E2A0] border-l-[3px] border-l-[#FBCF03] bg-[#FFF9E6] px-3.5 py-3">
                <span
                  className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FBCF03]/25 text-[#8A7400]"
                  aria-hidden
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 10v5" />
                    <path d="M12 7.5h.01" />
                  </svg>
                </span>
                <p className="text-[13px] leading-relaxed text-[#4B5160]">
                  <b className="font-semibold text-[#1A2332]">{t('explore.profile.menusDisclaimerLead')}</b>{' '}
                  {t('explore.profile.menusDisclaimerBody')}
                </p>
              </div>

              <div
                ref={menusTrackRef}
                onScroll={onMenusScroll}
                className="mt-4 flex snap-x snap-mandatory gap-[18px] overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {menus.map((menu, index) => (
                  <MenuCard
                    key={menu.id}
                    menu={menu}
                    cover={
                      menu.photoUrl ||
                      (images.length > 0 ? images[index % images.length] : null)
                    }
                    locale={locale}
                    t={t}
                  />
                ))}
              </div>

              {menus.length > 1 && (
                <div className="mt-1 flex justify-center gap-1.5">
                  {menus.map((menu, index) => (
                    <span
                      key={`${menu.id}-dot`}
                      className={`h-2 rounded-full ${index === menuIndex ? 'w-[22px] bg-[#1A2332]' : 'w-2 bg-[#D9D6CF]'}`}
                    />
                  ))}
                </div>
              )}

              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={handleContact}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-6 text-[14px] font-bold text-[#1C1C1C]"
                >
                  {t('explore.profile.menusCtaButton', { name: firstName })}
                </button>
              </div>
            </section>
          )}

          {/* Bon à savoir — demandé par le PDF / call, hors FAQ maquette */}
          {!loading && (
            <section className="mt-8">
              <h3 className="text-[22px] font-extrabold text-[#1A2332]">{t('explore.profile.goodToKnow')}</h3>
              <ul className="mt-4 space-y-3">
                {goodToKnowItems.map(({ key, icon: Icon }) => (
                  <li key={key} className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4B014] bg-white text-[#1A2332]">
                      <Icon />
                    </span>
                    <p className="text-[14px] leading-relaxed text-[#2B2F36]">
                      {t(`explore.profile.goodToKnowItems.${key}`)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Barre mobile collante (maquette) */}
        <div className="shrink-0 border-t border-[#E8E6E1] bg-white px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 text-[13px] leading-snug text-[#6B7280]">
              {typeof minPrice === 'number' && Number.isFinite(minPrice) ? (
                <p>
                  {locale === 'en' ? 'From' : 'Dès'}{' '}
                  <b className="text-[#1A2332]">{Math.round(minPrice)}€/pers.</b>
                </p>
              ) : (
                <p className="text-[#1A2332]">{displayName}</p>
              )}
              {typeof minGuests === 'number' && Number.isFinite(minGuests) && (
                <p className="text-[12px]">
                  {locale === 'en' ? `From ${minGuests} guests` : `À partir de ${minGuests} convives`}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleContact}
              disabled={contactLoading}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#FCD93A] via-[#FBCF03] to-[#EFB500] px-5 text-[14px] font-bold text-[#1C1C1C] disabled:opacity-70"
            >
              {contactLoading ? t('common.loading') : t('explore.profile.reserve')}
            </button>
          </div>
        </div>
      </div>

      {lightboxOpen && hero && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t('explore.profile.enlargePhoto')}
          onClick={() => setLightboxOpen(false)}
          onTouchStart={(event) => {
            lightboxTouchX.current = event.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(event) => {
            const startX = lightboxTouchX.current
            lightboxTouchX.current = null
            if (startX == null || imageCount < 2) return
            const endX = event.changedTouches[0]?.clientX
            if (endX == null) return
            const delta = endX - startX
            if (Math.abs(delta) < 48) return
            event.preventDefault()
            stepLightbox(delta < 0 ? 1 : -1)
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 z-[2] inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#111111]"
            aria-label={t('common.close')}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>

          {imageCount > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  stepLightbox(-1)
                }}
                className="absolute left-3 top-1/2 z-[2] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#111111] shadow-md sm:left-5"
                aria-label={t('explore.profile.prevPhoto')}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  stepLightbox(1)
                }}
                className="absolute right-3 top-1/2 z-[2] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#111111] shadow-md sm:right-5"
                aria-label={t('explore.profile.nextPhoto')}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          )}

          <img
            src={getOptimizedSupabaseImageUrl(images[activeImage] || hero, 1600, 82) ?? images[activeImage] ?? hero}
            alt={displayName}
            className="max-h-[88dvh] max-w-[min(100%,960px)] select-none rounded-2xl object-contain"
            draggable={false}
            onClick={(event) => event.stopPropagation()}
          />

          {imageCount > 1 && (
            <span className="pointer-events-none absolute bottom-5 left-1/2 z-[2] -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[12px] font-medium tabular-nums tracking-wide text-white">
              {activeImage + 1}/{imageCount}
            </span>
          )}
        </div>
      )}
    </aside>
  )
}

function MenuCard({
  menu,
  cover,
  locale,
  t,
}: {
  menu: ChefProfileMenu
  cover: string | null
  locale: string
  t: (key: string, params?: Record<string, string | number>) => string
}) {
  const [open, setOpen] = useState(false)
  const details = menu.details ?? []
  const title = resolveLocalizedText(menu.name, menu.nameEn, locale) || menu.name
  const description = resolveLocalizedText(menu.description, menu.descriptionEn, locale)
  const legacyCourses = details.length === 0 ? parseMenuCourses(description, locale) : []
  const priceLabel = formatPricePerPerson(menu.price, locale)
  const hasExpandableContent = details.length > 0 || legacyCourses.length > 0

  return (
    <article className="flex w-[min(82%,330px)] shrink-0 snap-start flex-col overflow-hidden rounded-[18px] border border-[#E8E6E1] bg-white">
      {cover ? (
        <div className="relative aspect-[4/3] bg-[#F4F4F4]">
          <FramedPhoto
            src={cover}
            alt=""
            width={640}
            quality={78}
            variant="thumb"
            fit="cover"
          />
          {priceLabel && (
            <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-[14px] font-extrabold text-[#1A2332] shadow-sm">
              {priceLabel}
            </span>
          )}
        </div>
      ) : (
        priceLabel && (
          <div className="px-5 pt-5">
            <span className="inline-block rounded-full bg-[#F4F4F4] px-3 py-1 text-[13px] font-extrabold text-[#1A2332]">
              {priceLabel}
            </span>
          </div>
        )
      )}
      <div className={`flex flex-1 flex-col px-5 pb-5 ${cover ? 'pt-4' : 'pt-3'}`}>
        <h4 className="text-[18px] font-bold leading-snug text-[#1A2332]">{title}</h4>
        {description && (
          <p className="mt-2 text-[14px] leading-relaxed text-[#4B5160]">{description}</p>
        )}

        {hasExpandableContent && (
          <div className="mt-4 border-t border-[#EFEDE8] pt-3">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
              className="group inline-flex w-full items-center justify-between gap-3 rounded-[10px] py-1.5 text-left transition hover:bg-[#FAFAF8]"
            >
              <span className="text-[13px] font-semibold tracking-[0.01em] text-[#1A2332]">
                {open ? t('explore.profile.collapseMenu') : t('explore.profile.discoverMenu')}
              </span>
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E8E6E1] bg-white text-[#1A2332] transition-transform duration-300 ${
                  open ? 'rotate-180' : ''
                }`}
                aria-hidden
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 7.5 10 12.5 15 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>

            <div
              className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-4 pb-1 pt-3">
                  {details.map((category) => {
                    const items = category.items
                      .map((item) => resolveLocalizedText(item.name_fr, item.name_en, locale))
                      .filter((value): value is string => Boolean(value))
                    if (items.length === 0) return null
                    return (
                      <div key={`${menu.id}-${category.key}`} className="border-b border-[#F1EEE8] pb-3 last:border-b-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1A2332]">
                            {categoryLabel(category.key, locale)}
                          </p>
                          {category.selection === 'choice' && (
                            <span className="rounded-full bg-[#FFF6D6] px-2 py-0.5 text-[11px] font-semibold text-[#8A7400]">
                              {t('explore.profile.menuChoice')}
                            </span>
                          )}
                        </div>
                        <ul className="mt-2 space-y-1.5">
                          {items.map((item) => (
                            <li
                              key={`${menu.id}-${category.key}-${item}`}
                              className="flex gap-2 text-[14px] leading-relaxed text-[#2B2F36]"
                            >
                              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[#D4B014]" aria-hidden />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}

                  {details.length === 0 &&
                    legacyCourses.map((course) => (
                      <div key={`${menu.id}-${course.label}`}>
                        <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#1A2332]">
                          {course.label}
                        </p>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-[#2B2F36]">{course.body}</p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

function FactIcon({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#D4B014] bg-white">
      <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="#1A2332" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  )
}

function VerifiedIcon() {
  return (
    <svg className="h-3.5 w-3.5 text-[#34C759]" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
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
