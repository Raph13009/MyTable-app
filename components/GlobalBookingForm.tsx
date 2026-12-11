'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { useTranslation } from '@/hooks/useTranslation'
import { getMinBookingDate } from '@/lib/dateUtils'
import { createClient } from '@/lib/supabase/client'
import {
  trackBookingCompleted,
  trackGlobalBookingFormStarted,
  trackGlobalBookingStepCompleted,
  trackGlobalBookingStepView,
  trackGlobalBookingValidationError,
} from '@/lib/analytics/booking-funnel'
import { EventAddressAutocomplete } from '@/components/booking/EventAddressAutocomplete'
import { splitFullNameForBooking } from '@/lib/splitFullName'
import { estimateBookingAmount } from '@/lib/globalBooking'
import {
  GLOBAL_SERVICE_COPY,
  type GlobalServiceSlug,
} from '@/lib/globalBookingRoutes'
import type { Locale } from '@/lib/i18n'

type GlobalBookingFormProps = {
  serviceSlug: GlobalServiceSlug
  initialLocale?: Locale
}

export default function GlobalBookingForm({
  serviceSlug,
  initialLocale,
}: GlobalBookingFormProps) {
  const copy = GLOBAL_SERVICE_COPY[serviceSlug]
  const serviceType = copy.serviceType
  const { t, locale } = useTranslation(
    initialLocale ? { initialLocale } : undefined
  )
  const router = useRouter()

  // Step 1 = détails, step 2 = compte (le service est déjà fixé par l’URL)
  const [page, setPage] = useState(1)
  const funnelMeta = useMemo(
    () => ({ service_type: serviceType }),
    [serviceType]
  )
  const trackedPage = useRef<number | null>(null)
  const [budget, setBudget] = useState('')
  const [guestsCount, setGuestsCount] = useState('4')
  const [bookingDate, setBookingDate] = useState('')
  const [mealTime, setMealTime] = useState<'dejeuner' | 'diner' | ''>('')
  const [eventAddress, setEventAddress] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [fullAddress, setFullAddress] = useState('')
  const [eventLatitude, setEventLatitude] = useState<number | null>(null)
  const [eventLongitude, setEventLongitude] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signup')
  const [userId, setUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserId(data.user.id)
        setEmail(data.user.email || '')
      }
    })
  }, [])

  const minBudget = copy.minBudget
  const isEn = locale === 'en'
  const title = isEn ? copy.titleEn : copy.titleFr
  const subtitle = isEn ? copy.subtitleEn : copy.subtitleFr
  const budgetUnit = isEn ? copy.budgetUnitEn : copy.budgetUnitFr
  const perPersonTotal = useMemo(() => {
    if (serviceType === 'mise_en_demeure') return null
    return estimateBookingAmount({
      serviceType,
      budget: Number(budget),
      guestsCount: Number(guestsCount),
    }).estimatedTotal
  }, [serviceType, budget, guestsCount])

  const steps = useMemo(
    () => [
      { id: 0, label: t('booking.globalStepService'), done: true },
      { id: 1, label: t('booking.globalStepDetails'), done: page > 1 },
      { id: 2, label: t('booking.globalStepFinalize'), done: false },
    ],
    [t, page]
  )

  // GTM/GA4 — global 3 steps: service (URL) → details → finalize
  useEffect(() => {
    trackGlobalBookingFormStarted(funnelMeta)
    trackGlobalBookingStepView({ step_number: 1, ...funnelMeta })
    trackGlobalBookingStepCompleted({ step_number: 1, ...funnelMeta })
    trackGlobalBookingStepView({ step_number: 2, ...funnelMeta })
    trackedPage.current = 1
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (page === 2 && trackedPage.current !== 2) {
      trackGlobalBookingStepView({ step_number: 3, ...funnelMeta })
      trackedPage.current = 2
    }
  }, [page, funnelMeta])

  const goNext = () => {
    setError('')
    if (page === 1) {
      const b = Number(budget)
      if (!Number.isFinite(b) || b < minBudget) {
        trackGlobalBookingValidationError({
          step_number: 2,
          errorFields: ['budget'],
          ...funnelMeta,
        })
        setError(isEn ? `Minimum budget: ${minBudget} €` : `Budget minimum : ${minBudget} €`)
        return
      }
      if (!guestsCount || Number(guestsCount) < 1) {
        trackGlobalBookingValidationError({
          step_number: 2,
          errorFields: ['guestsCount'],
          ...funnelMeta,
        })
        setError(isEn ? 'Guests required' : 'Nombre de convives requis')
        return
      }
      if (!city || !postalCode) {
        trackGlobalBookingValidationError({
          step_number: 2,
          errorFields: ['city', 'postalCode'],
          ...funnelMeta,
        })
        setError(isEn ? 'Address required' : 'Adresse requise')
        return
      }
      if (serviceType === 'repas_domicile' && !mealTime) {
        trackGlobalBookingValidationError({
          step_number: 2,
          errorFields: ['mealTime'],
          ...funnelMeta,
        })
        setError(isEn ? 'Meal time required' : 'Moment du repas requis')
        return
      }
      if (serviceType !== 'mise_en_demeure' && !bookingDate) {
        trackGlobalBookingValidationError({
          step_number: 2,
          errorFields: ['bookingDate'],
          ...funnelMeta,
        })
        setError(isEn ? 'Date required' : 'Date requise')
        return
      }
      trackGlobalBookingStepCompleted({ step_number: 2, ...funnelMeta })
      setPage(2)
    }
  }

  const ensureAuth = async (): Promise<boolean> => {
    const supabase = createClient()
    if (userId) return true
    if (!email.trim() || !password) {
      trackGlobalBookingValidationError({
        step_number: 3,
        errorFields: ['email', 'password'],
        ...funnelMeta,
      })
      setError(isEn ? 'Email and password required' : 'Email et mot de passe requis')
      return false
    }
    if (mode === 'signin') {
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signErr) {
        setError(signErr.message)
        return false
      }
      return true
    }
    const { firstName, lastName } = splitFullNameForBooking(fullName)
    if (!firstName || !phone.trim()) {
      trackGlobalBookingValidationError({
        step_number: 3,
        errorFields: ['fullName', 'phone'],
        ...funnelMeta,
      })
      setError(isEn ? 'Name and phone required' : 'Nom et téléphone requis')
      return false
    }
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        password,
        firstName,
        lastName,
        phone: phone.trim(),
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error || 'Erreur inscription')
      return false
    }
    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (signErr) {
      setError(signErr.message)
      return false
    }
    return true
  }

  const handleSubmit = async () => {
    setError('')
    setSubmitting(true)
    try {
      const ok = await ensureAuth()
      if (!ok) return

      if (!fullName.trim() || !phone.trim()) {
        trackGlobalBookingValidationError({
          step_number: 3,
          errorFields: ['fullName', 'phone'],
          ...funnelMeta,
        })
        setError(isEn ? 'Name and phone required' : 'Nom et téléphone requis')
        return
      }
      const { firstName, lastName } = splitFullNameForBooking(fullName)
      const res = await fetch('/api/bookings/global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType,
          budget: Number(budget),
          guestsCount: Number(guestsCount),
          firstName: firstName || 'Client',
          lastName: lastName || '—',
          phone: phone.trim(),
          city,
          postalCode,
          fullAddress: fullAddress || eventAddress || `${city} ${postalCode}`,
          eventLatitude,
          eventLongitude,
          bookingDate: bookingDate || null,
          mealTime: mealTime || null,
          notes,
          locale,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        trackGlobalBookingValidationError({
          step_number: 3,
          errorFields: ['generic'],
          ...funnelMeta,
        })
        setError(data.error || 'Erreur')
        return
      }
      trackGlobalBookingStepCompleted({ step_number: 3, ...funnelMeta })
      trackBookingCompleted({
        form_type: 'global',
        service_type: serviceType,
        booking_request_id: data.bookingIds?.[0] || data.groupId,
      })
      router.push(data.matched > 0 ? '/dashboard?global=1' : '/dashboard?global=0')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FCFCFA]">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-black/15 bg-[#FBCF03] shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
        <div className="relative mx-auto flex max-w-3xl items-center justify-center px-4 py-2.5 sm:py-3.5">
          <Link href="/" className="absolute left-4 top-1/2 -translate-y-1/2 sm:left-6">
            <span className="sr-only">MyTable</span>
          </Link>
          <img
            src="/logo-banner.jpeg"
            alt="MyTable"
            className="h-10 w-auto object-contain sm:h-12"
          />
          <div className="absolute right-4 top-1/2 -translate-y-1/2 sm:right-6">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-[5.5rem] sm:px-6 sm:pt-28">
        <div className="mb-8 overflow-hidden rounded-[28px] border border-black/5 bg-white shadow-[0_18px_50px_rgba(26,35,50,0.08)]">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#FFF8D6] via-white to-[#F7F7F4] px-6 pb-7 pt-7 sm:px-10 sm:pb-9 sm:pt-9">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#FBCF03]/35 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-10 h-40 w-40 rounded-full bg-[#FBCF03]/20 blur-3xl" />
            <h1 className="relative text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">
              {title}
            </h1>
            <p className="relative mt-3 max-w-xl text-[15px] leading-relaxed text-neutral-600 sm:text-base">
              {subtitle}
            </p>
          </div>

          <div className="border-t border-neutral-100 px-6 py-5 sm:px-10">
            <ol className="flex items-center gap-2 sm:gap-3">
              {steps.map((step, index) => {
                const active = (page === 1 && step.id === 1) || (page === 2 && step.id === 2)
                const complete = step.done || (step.id === 1 && page === 2)
                return (
                  <li key={step.id} className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                        complete
                          ? 'bg-[#FBCF03] text-neutral-900'
                          : active
                            ? 'border-2 border-[#FBCF03] bg-white text-neutral-900'
                            : 'border border-neutral-200 bg-neutral-50 text-neutral-400'
                      }`}
                    >
                      {complete ? (
                        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-7.25 7.25a1 1 0 01-1.414 0l-3.25-3.25a1 1 0 011.414-1.414L8.5 11.586l6.543-6.543a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      ) : (
                        index + 1
                      )}
                    </div>
                    <span
                      className={`truncate text-xs font-semibold sm:text-sm ${
                        active || complete ? 'text-neutral-900' : 'text-neutral-400'
                      }`}
                    >
                      {step.label}
                    </span>
                    {index < steps.length - 1 && (
                      <div className="ml-auto hidden h-px flex-1 bg-neutral-200 sm:block" />
                    )}
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="space-y-5 border-t border-neutral-100 px-6 py-7 sm:px-10 sm:py-8">
            {page === 1 && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-800">
                      {isEn ? 'Max budget' : 'Budget maximum'} ({budgetUnit}) *
                    </label>
                    <Input
                      type="number"
                      min={minBudget}
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder={`≥ ${minBudget}`}
                      className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                    />
                    <p className="mt-1.5 text-xs text-neutral-500">
                      {isEn ? `Minimum ${minBudget} €` : `Minimum ${minBudget} €`}
                    </p>
                    {serviceType === 'mise_en_demeure' && (
                      <div
                        role="note"
                        className="mt-2.5 flex gap-2.5 rounded-[12px] border border-[#F0E2A0] border-l-[3px] border-l-[#FBCF03] bg-[#FFF9E6] px-3 py-2.5"
                      >
                        <span
                          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FBCF03]/25 text-[#8A7400]"
                          aria-hidden
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 10v5" />
                            <path d="M12 7.5h.01" />
                          </svg>
                        </span>
                        <p className="text-[13px] leading-relaxed text-[#4B5160]">
                          {t('booking.globalBudgetExcludesFood')}
                        </p>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-800">
                      {isEn ? 'Guests' : 'Convives'} *
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={guestsCount}
                      onChange={(e) => setGuestsCount(e.target.value)}
                      className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                    />
                  </div>
                </div>

                {perPersonTotal != null && (
                  <p className="rounded-xl bg-[#FFF8D6] px-4 py-3 text-sm font-medium text-neutral-900">
                    {isEn
                      ? `Estimated total: ${budget} € × ${guestsCount} guests = ${perPersonTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
                      : `Total estimé : ${budget} € × ${guestsCount} convives = ${perPersonTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`}
                  </p>
                )}

                {serviceType !== 'mise_en_demeure' && (
                  <div className={`grid gap-4 ${serviceType === 'repas_domicile' ? 'sm:grid-cols-2' : ''}`}>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-neutral-800">
                        {isEn ? 'Date' : 'Date'} *
                      </label>
                      <Input
                        type="date"
                        min={getMinBookingDate()}
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                      />
                    </div>
                    {serviceType === 'repas_domicile' && (
                      <div>
                        <p className="mb-2 text-sm font-medium text-neutral-800">
                          {isEn ? 'Meal time' : 'Moment du repas'} *
                        </p>
                        <div className="grid h-[50px] grid-cols-2 gap-0.5 rounded-xl border-2 border-neutral-200 bg-neutral-50 p-0.5">
                          {([
                            { value: 'dejeuner' as const, label: isEn ? 'Lunch' : 'Déjeuner' },
                            { value: 'diner' as const, label: isEn ? 'Dinner' : 'Dîner' },
                          ]).map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => setMealTime(option.value)}
                              className={`rounded-[10px] text-sm font-semibold transition ${
                                mealTime === option.value
                                  ? 'bg-[#FBCF03] text-neutral-900 shadow-sm'
                                  : 'text-neutral-600 hover:bg-white'
                              }`}
                              aria-pressed={mealTime === option.value}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <EventAddressAutocomplete
                  label={`${isEn ? 'Event address' : 'Adresse de l’événement'} *`}
                  placeholder={isEn ? 'City or street' : 'Ville ou adresse'}
                  value={eventAddress}
                  locale={locale}
                  inputClassName="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                  onChange={(v) => {
                    setEventAddress(v)
                    setCity('')
                    setPostalCode('')
                    setFullAddress('')
                    setEventLatitude(null)
                    setEventLongitude(null)
                  }}
                  onPick={(payload) => {
                    setEventAddress(payload.fullAddress)
                    setFullAddress(payload.fullAddress)
                    setCity(payload.city)
                    setPostalCode(payload.postalCode)
                    setEventLatitude(payload.latitude)
                    setEventLongitude(payload.longitude)
                  }}
                />

                <div>
                  <label className="mb-2 block text-sm font-medium text-neutral-800">
                    {t('booking.chefNoteLabel')}
                  </label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder={t('booking.chefNotePlaceholder')}
                    className="rounded-xl border-neutral-200 bg-[#FCFCFA]"
                  />
                </div>
              </>
            )}

            {page === 2 && (
              <>
                <div className="rounded-2xl border border-[#FBCF03]/40 bg-[#FFF8D6]/50 px-4 py-3.5 sm:px-5">
                  <p className="text-sm font-semibold text-neutral-900">{title}</p>
                  <p className="mt-1 text-sm text-neutral-600">
                    {perPersonTotal != null
                      ? isEn
                        ? `${budget} € / guest × ${guestsCount} = ${perPersonTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
                        : `${budget} € / personne × ${guestsCount} = ${perPersonTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
                      : `${budget} € · ${guestsCount} ${isEn ? 'guests' : 'convives'}`}
                    {city ? ` · ${city}` : ''}
                  </p>
                </div>

                {!userId && (
                  <>
                    <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 p-1">
                      <button
                        type="button"
                        onClick={() => setMode('signup')}
                        className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                          mode === 'signup' ? 'bg-[#FBCF03] text-neutral-900' : 'text-neutral-600'
                        }`}
                      >
                        {isEn ? 'Create account' : 'Créer un compte'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('signin')}
                        className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                          mode === 'signin' ? 'bg-[#FBCF03] text-neutral-900' : 'text-neutral-600'
                        }`}
                      >
                        {isEn ? 'Sign in' : 'Connexion'}
                      </button>
                    </div>

                    {mode === 'signup' && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          label={isEn ? 'Full name' : 'Nom complet'}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                        />
                        <Input
                          label={isEn ? 'Phone' : 'Téléphone'}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                        />
                      </div>
                    )}
                    {mode === 'signin' && (
                      <Input
                        label={isEn ? 'Phone (for booking)' : 'Téléphone (réservation)'}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                      />
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        type="email"
                        label="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                      />
                      <Input
                        type="password"
                        label={isEn ? 'Password' : 'Mot de passe'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                      />
                    </div>
                  </>
                )}

                {userId && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-600">
                      {isEn ? 'Signed in as' : 'Connecté :'}{' '}
                      <span className="font-semibold text-neutral-900">{email}</span>
                    </div>
                    <Input
                      label={isEn ? 'Full name' : 'Nom complet'}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                    />
                    <Input
                      label={isEn ? 'Phone' : 'Téléphone'}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="rounded-xl border-neutral-200 bg-[#FCFCFA] py-3.5"
                    />
                  </div>
                )}
              </>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center">
              {page > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setPage(1)
                  }}
                  className="text-sm font-semibold text-neutral-600 transition hover:text-neutral-900 sm:px-2"
                >
                  {isEn ? 'Back' : 'Retour'}
                </button>
              ) : (
                <Link
                  href="/book/global"
                  className="text-sm font-semibold text-neutral-600 transition hover:text-neutral-900 sm:px-2"
                >
                  {isEn ? 'Other services' : 'Autres services'}
                </Link>
              )}
              {page < 2 ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={goNext}
                  className="flex-1 rounded-full py-3.5 text-[15px] shadow-[0_8px_20px_rgba(251,207,3,0.35)]"
                >
                  {isEn ? 'Continue' : 'Continuer'}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="flex-1 rounded-full py-3.5 text-[15px] shadow-[0_8px_20px_rgba(251,207,3,0.35)]"
                >
                  {submitting
                    ? '…'
                    : isEn
                      ? 'Send my request'
                      : 'Envoyer ma demande'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
