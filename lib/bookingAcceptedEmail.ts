/**
 * Email client après acceptation chef.
 * - Demande personnelle → trame simple (messagerie, sans profil)
 * - Demande globale / reprise manuelle → trame profil (portrait texte + galerie)
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail, emailLayout, emailSubjects } from '@/lib/email'
import { getLocaleFromBookingNotes, isGlobalBookingNotes } from '@/lib/globalBooking'
import { isManualReassignNotes } from '@/lib/manualReassign'
import { escapeHtml, getBaseUrl } from '@/lib/utils'
import type { Locale } from '@/lib/i18n'

export type BookingAcceptedVariant = 'simple' | 'accept' | 'manual'

export type BookingAcceptedProfile = {
  profilePicture?: string | null
  portraitText?: string | null
  galleryUrls?: string[] | null
  variant?: BookingAcceptedVariant
  locale?: Locale
}

type ChefEmailRow = {
  email?: string | null
  name?: string | null
  profile_picture?: string | null
  portrait_fr?: string | null
  portrait_en?: string | null
  dish_photos?: unknown
}

type BookingEmailRow = {
  email: string
  first_name?: string | null
  last_name?: string | null
  notes?: string | null
  chef_id: string
}

const COPY = {
  fr: {
    subjectSimple: 'Réservation acceptée',
    subjectGlobal: 'Un chef est disponible pour votre événement !',
    subjectManual: 'Bonne nouvelle, nous avons trouvé votre chef !',
    titleSimple: 'Réservation acceptée',
    titleGlobal: 'Un chef est disponible pour votre événement !',
    titleManual: 'Bonne nouvelle, nous avons trouvé votre chef !',
    hello: (name: string) => `Bonjour ${name},`,
    simpleBody: (chefFirst: string, chefLast: string) => {
      const chefLabel = [chefFirst, chefLast].filter(Boolean).join(' ')
      return `Excellente nouvelle ! Votre demande de réservation a été acceptée par le Chef <strong>${escapeHtml(chefLabel)}</strong>.`
    },
    simpleChat: 'Connectez-vous pour échanger avec votre chef depuis votre espace de conversation.',
    globalIntro: (chefFirst: string) =>
      `Bonne nouvelle ! Chef <strong>${escapeHtml(chefFirst)}</strong> est disponible pour vous accompagner sur votre événement à venir !`,
    manualIntro: (chefFirst: string) =>
      `Bonne nouvelle ! Nous avons trouvé un chef pour votre événement : Chef <strong>${escapeHtml(chefFirst)}</strong> !`,
    manualSub:
      'Il a bien pris connaissance de votre demande et est dès à présent disponible pour échanger avec vous.',
    portraitHeading: (chefFirst: string) => `Portrait de ${chefFirst}`,
    messaging:
      'Le chef a pris connaissance de votre demande et se tient à votre disposition pour échanger avec vous. Vous pouvez dès maintenant lui écrire directement via notre messagerie sécurisée afin de discuter du menu, de vos envies et de tous les détails de votre événement.',
    closingLead: 'Nous avons hâte de vous aider à concrétiser ce moment !',
    closingSoon: 'À très bientôt,',
    team: "L'équipe MyTable",
    cta: 'Échanger avec le chef',
  },
  en: {
    subjectSimple: 'Booking accepted',
    subjectGlobal: 'A chef is available for your event!',
    subjectManual: 'Great news — we found your chef!',
    titleSimple: 'Booking accepted',
    titleGlobal: 'A chef is available for your event!',
    titleManual: 'Great news — we found your chef!',
    hello: (name: string) => `Hello ${name},`,
    simpleBody: (chefFirst: string, chefLast: string) => {
      const chefLabel = [chefFirst, chefLast].filter(Boolean).join(' ')
      return `Great news! Your booking request has been accepted by Chef <strong>${escapeHtml(chefLabel)}</strong>.`
    },
    simpleChat: 'Sign in to chat with your chef from your conversation space.',
    globalIntro: (chefFirst: string) =>
      `Great news! Chef <strong>${escapeHtml(chefFirst)}</strong> is available to support you for your upcoming event!`,
    manualIntro: (chefFirst: string) =>
      `Great news! We found a chef for your event: Chef <strong>${escapeHtml(chefFirst)}</strong>!`,
    manualSub: 'They reviewed your request and are now available to chat with you.',
    portraitHeading: (chefFirst: string) => `Portrait of ${chefFirst}`,
    messaging:
      'The chef has reviewed your request and is ready to chat with you. You can write to them now through our secure messaging to discuss the menu, your wishes, and every detail of your event.',
    closingLead: 'We look forward to helping you make this moment happen!',
    closingSoon: 'See you soon,',
    team: 'The MyTable team',
    cta: 'Chat with the chef',
  },
} as const

export function normalizeEmailLocale(locale?: string | null): Locale {
  return locale === 'en' ? 'en' : 'fr'
}

export function resolveChefPortraitText(
  chef: Pick<ChefEmailRow, 'portrait_fr' | 'portrait_en'> | null | undefined,
  locale: Locale
): string | null {
  const fr = typeof chef?.portrait_fr === 'string' ? chef.portrait_fr.trim() : ''
  const en = typeof chef?.portrait_en === 'string' ? chef.portrait_en.trim() : ''
  if (locale === 'en') return en || fr || null
  return fr || en || null
}

export function resolveChefGalleryUrls(dishPhotos: unknown, limit = 4): string[] {
  if (!Array.isArray(dishPhotos)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of dishPhotos) {
    if (typeof item !== 'string') continue
    const url = item.trim()
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push(url)
    if (out.length >= limit) break
  }
  return out
}

export function buildChatLoginUrl(chatUrl: string, baseUrl?: string): string {
  const appUrl = getBaseUrl(baseUrl)
  const loginNext = chatUrl || `${appUrl}/`
  let nextPath = loginNext
  try {
    if (loginNext.startsWith('http')) {
      const parsed = new URL(loginNext)
      nextPath = parsed.pathname + parsed.search
    }
  } catch {
    nextPath = '/'
  }
  return `${appUrl}/login?next=${encodeURIComponent(nextPath)}`
}

export function resolveBookingAcceptedVariant(notes: string | null | undefined): BookingAcceptedVariant {
  if (isManualReassignNotes(notes)) return 'manual'
  if (isGlobalBookingNotes(notes)) return 'accept'
  return 'simple'
}

export function getBookingAcceptedSubject(variant: BookingAcceptedVariant, locale: Locale = 'fr'): string {
  const copy = COPY[locale]
  if (variant === 'manual') return copy.subjectManual
  if (variant === 'accept') return copy.subjectGlobal
  return copy.subjectSimple
}

export function buildBookingAcceptedToClientHtml(
  clientFirstName: string,
  chefFirstName: string,
  chefLastName: string,
  chatUrl: string,
  baseUrl?: string,
  profile?: BookingAcceptedProfile
): string {
  const locale = normalizeEmailLocale(profile?.locale)
  const copy = COPY[locale]
  const variant = profile?.variant || 'accept'
  const loginUrl = buildChatLoginUrl(chatUrl, baseUrl)
  const clientName = (clientFirstName || '').trim()
  const chefFirst = (chefFirstName || '').trim() || 'Chef'
  const chefLast = (chefLastName || '').trim()
  const safeClient = escapeHtml(clientName || (locale === 'en' ? 'there' : ''))
  const safeChefFirst = escapeHtml(chefFirst)

  const ctaHtml = `
    <div class="email-cta" style="text-align:center;margin:28px 0;">
      <a href="${escapeHtml(loginUrl)}" class="email-button-yellow" style="display:inline-block;padding:14px 32px;text-decoration:none;border-radius:999px;font-weight:600;font-size:16px;background-color:#FBCF03;color:#000;">
        ${escapeHtml(copy.cta)}
      </a>
    </div>
  `

  const closingHtml = `
    <p>${escapeHtml(copy.closingLead)}<br/>${escapeHtml(copy.closingSoon)}</p>
    <p style="margin-top:8px;font-size:13px;color:#666;font-style:italic;">${escapeHtml(copy.team)}</p>
  `

  if (variant === 'simple') {
    const content = `
      <p>${copy.hello(safeClient)}</p>
      <p>${copy.simpleBody(chefFirst, chefLast)}</p>
      <p>${escapeHtml(copy.simpleChat)}</p>
      ${ctaHtml}
    `
    return emailLayout({
      title: copy.titleSimple,
      content,
      baseUrl,
      lang: locale,
    })
  }

  const avatar = profile?.profilePicture?.trim()
  const portrait = profile?.portraitText?.trim()
  const gallery = resolveChefGalleryUrls(profile?.galleryUrls, 4)

  const avatarHtml = avatar
    ? `<div style="text-align:center;margin:16px 0;">
        <img src="${escapeHtml(avatar)}" alt="${safeChefFirst}" width="96" height="96" style="border-radius:48px;object-fit:cover;display:inline-block;border:2px solid #FBCF03;" />
      </div>`
    : ''

  const portraitHtml = portrait
    ? `<p style="margin:16px 0 8px;font-weight:700;font-size:16px;">${escapeHtml(copy.portraitHeading(chefFirst))}</p>
       <p style="margin:0 0 16px;white-space:pre-line;line-height:1.7;color:#222;">${escapeHtml(portrait)}</p>`
    : ''

  const galleryHtml =
    gallery.length > 0
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 20px;width:100%;">
          <tr>
            ${gallery
              .map(
                (url) =>
                  `<td style="padding:4px;width:25%;vertical-align:top;">
                    <img src="${escapeHtml(url)}" alt="" width="140" height="105" style="width:100%;max-width:140px;height:105px;object-fit:cover;border-radius:8px;display:block;" />
                  </td>`
              )
              .join('')}
          </tr>
        </table>`
      : ''

  const intro =
    variant === 'manual'
      ? `<p>${copy.manualIntro(chefFirst)}</p><p>${escapeHtml(copy.manualSub)}</p>`
      : `<p>${copy.globalIntro(chefFirst)}</p>`

  const content = `
    <p>${copy.hello(safeClient)}</p>
    ${intro}
    ${avatarHtml}
    ${portraitHtml}
    ${galleryHtml}
    <p>${escapeHtml(copy.messaging)}</p>
    ${ctaHtml}
    ${closingHtml}
  `

  return emailLayout({
    title: variant === 'manual' ? copy.titleManual : copy.titleGlobal,
    content,
    baseUrl,
    lang: locale,
  })
}

export async function sendBookingAcceptedClientEmail(
  supabase: SupabaseClient,
  booking: BookingEmailRow,
  chatUrl: string,
  baseUrl?: string,
  locale?: string | null
): Promise<void> {
  const emailLocale = normalizeEmailLocale(locale ?? getLocaleFromBookingNotes(booking.notes))
  const variant = resolveBookingAcceptedVariant(booking.notes)

  const { data: chef } = await supabase
    .from('chefs')
    .select('email, name, profile_picture, portrait_fr, portrait_en, dish_photos')
    .eq('id', booking.chef_id)
    .single()

  const chefRow = (chef || {}) as ChefEmailRow
  const chefFullName = chefRow.name || 'Chef'
  const chefNameParts = chefFullName.trim().split(/\s+/)
  const chefFirstName = chefNameParts[0] || chefFullName
  const chefLastName = chefNameParts.slice(1).join(' ') || ''

  const profile: BookingAcceptedProfile =
    variant === 'simple'
      ? { variant: 'simple', locale: emailLocale }
      : {
          variant,
          locale: emailLocale,
          profilePicture: chefRow.profile_picture || null,
          portraitText: resolveChefPortraitText(chefRow, emailLocale),
          galleryUrls: resolveChefGalleryUrls(chefRow.dish_photos),
        }

  const subject =
    variant === 'manual'
      ? emailSubjects.bookingManualMatchToClient
      : variant === 'accept'
        ? emailSubjects.bookingAcceptedToClient
        : getBookingAcceptedSubject('simple', emailLocale)

  // Prefer localized subjects for EN while keeping FR subjects on emailSubjects for ops consistency.
  const localizedSubject =
    emailLocale === 'en' ? getBookingAcceptedSubject(variant, 'en') : subject

  await sendEmail({
    to: booking.email,
    subject: localizedSubject,
    html: buildBookingAcceptedToClientHtml(
      booking.first_name || '',
      chefFirstName,
      chefLastName,
      chatUrl,
      baseUrl,
      profile
    ),
  })
}
