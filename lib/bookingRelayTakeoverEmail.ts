/**
 * #34 — mail client unique « Nous prenons le relais »
 * (refus chef sans annexe contactée, ou expiration de la fenêtre 3h).
 */

import type { Locale } from '@/lib/i18n'
import { emailLayout } from '@/lib/email'
import { escapeHtml } from '@/lib/utils'

const COPY = {
  fr: {
    subject: 'Nous prenons le relais pour votre demande !',
    title: 'Nous prenons le relais pour votre demande !',
    hello: (name: string) => `Bonjour ${name},`,
    intro: 'Nous revenons vers vous concernant votre demande.',
    unavailable:
      "Le chef que vous aviez initialement choisi n'est malheureusement plus disponible à cette date.",
    reassure:
      "Pas d'inquiétude, notre équipe prend le relais et se mobilise dès maintenant pour vous trouver un autre chef qui correspond pleinement à vos envies, à vos besoins et à votre budget.",
    select:
      "Nous allons sélectionner jusqu'à deux profils adaptés à votre projet afin de vous permettre d'avancer sereinement dans la préparation de votre événement.",
    closing: 'Nous revenons vers vous au plus vite !',
    team: "L'équipe MyTable",
  },
  en: {
    subject: "We're taking over your request!",
    title: "We're taking over your request!",
    hello: (name: string) => `Hello ${name},`,
    intro: "We're getting back to you about your request.",
    unavailable:
      'The chef you initially chose is unfortunately no longer available on that date.',
    reassure:
      "Don't worry — our team is taking over and is already working to find another chef who fully matches your wishes, needs, and budget.",
    select:
      "We'll select up to two profiles suited to your project so you can move forward calmly with preparing your event.",
    closing: "We'll get back to you as soon as possible!",
    team: 'The MyTable team',
  },
} as const

export function normalizeRelayEmailLocale(locale?: string | null): Locale {
  return locale === 'en' ? 'en' : 'fr'
}

export function getBookingRelayTakeoverSubject(locale?: string | null): string {
  return COPY[normalizeRelayEmailLocale(locale)].subject
}

export function mealMomentLabel(mealTime?: string | null): string | null {
  if (mealTime === 'dejeuner') return 'Déjeuner'
  if (mealTime === 'diner') return 'Dîner'
  return null
}

export function formatGuestsLabel(guestsCount?: number | null, childrenCount?: number | null): string {
  const guests = Number(guestsCount)
  if (!Number.isFinite(guests) || guests <= 0) return '—'
  const children = Number(childrenCount)
  if (Number.isFinite(children) && children > 0) {
    return `${guests} (dont ${children} ${children === 1 ? 'enfant' : 'enfants'})`
  }
  return String(guests)
}

export function formatBudgetLabel(amount?: number | null): string {
  const value = Number(amount)
  if (!Number.isFinite(value) || value <= 0) return '—'
  return `${value.toFixed(2)} €`
}

/** E6 / E12 — alerte équipe. La trame courte reste, avec le moment, les convives et le budget. */
export function buildRelayTakeoverOpsHtml(input: {
  bookingId: string
  clientLabel: string
  clientEmail: string
  city?: string | null
  bookingDate?: string | null
  mealTimeLabel?: string | null
  guestsLabel?: string | null
  totalBudgetLabel?: string | null
}): string {
  const city = input.city?.trim() || '—'
  const date = input.bookingDate?.trim() || '—'
  const meal = input.mealTimeLabel?.trim() || '—'
  const guests = input.guestsLabel?.trim() || '—'
  const budget = input.totalBudgetLabel?.trim() || '—'
  return `
      <p>Fin de chaîne chefs (refus ou délai) — aucun acceptant.</p>
      <ul>
        <li><strong>Booking:</strong> ${escapeHtml(input.bookingId)}</li>
        <li><strong>Client:</strong> ${escapeHtml(input.clientLabel)} &lt;${escapeHtml(input.clientEmail)}&gt;</li>
        <li><strong>Ville:</strong> ${escapeHtml(city)}</li>
        <li><strong>Date:</strong> ${escapeHtml(date)}</li>
        <li><strong>Moment du repas:</strong> ${escapeHtml(meal)}</li>
        <li><strong>Nombre de convives:</strong> ${escapeHtml(guests)}</li>
        <li><strong>Budget total:</strong> ${escapeHtml(budget)}</li>
      </ul>
      <p>Action: sélectionner jusqu'à 2 profils adaptés (trame p.28).</p>
    `
}

export function buildBookingRelayTakeoverToClientHtml(
  clientFirstName: string,
  baseUrl?: string,
  locale?: string | null
): string {
  const lang = normalizeRelayEmailLocale(locale)
  const t = COPY[lang]
  const safeName = escapeHtml(clientFirstName || '')

  const content = `
      <p>${t.hello(safeName)}</p>
      <p>${t.intro}</p>
      <p>${t.unavailable}</p>
      <p>${t.reassure}</p>
      <p>${t.select}</p>
      <p>${t.closing}</p>
      <p style="margin-top: 24px; padding-top: 24px; border-top: 1px solid #e8e8e8; font-size: 13px; color: #666; font-style: italic;">
        ${t.team}
      </p>
    `

  return emailLayout({
    title: t.title,
    content,
    baseUrl,
  })
}
