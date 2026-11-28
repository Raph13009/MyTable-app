'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useTranslation } from '@/hooks/useTranslation'
import { getMinBookingDate } from '@/lib/dateUtils'
import { createClient } from '@/lib/supabase/client'
import { EventAddressAutocomplete } from '@/components/booking/EventAddressAutocomplete'
import { GLOBAL_BUDGET_MIN, type GlobalServiceType } from '@/lib/globalBooking'
import { splitFullNameForBooking } from '@/lib/splitFullName'

const SERVICES: Array<{ id: GlobalServiceType; labelFr: string; labelEn: string; unitFr: string }> = [
  { id: 'repas_domicile', labelFr: 'Repas à domicile', labelEn: 'Home dining', unitFr: '€ / personne' },
  { id: 'cours_cuisine', labelFr: 'Cours de cuisine', labelEn: 'Cooking class', unitFr: '€ / personne' },
  { id: 'mise_en_demeure', labelFr: 'Chef à demeure', labelEn: 'Private chef', unitFr: '€ / jour' },
]

export default function GlobalBookingForm() {
  const { locale } = useTranslation()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [serviceType, setServiceType] = useState<GlobalServiceType | null>(null)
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

  const minBudget = serviceType ? GLOBAL_BUDGET_MIN[serviceType] : 0
  const stepLabel = `${locale === 'en' ? 'Step' : 'Étape'} ${page} / 3`

  const goNext = () => {
    setError('')
    if (page === 1) {
      if (!serviceType) {
        setError(locale === 'en' ? 'Choose a service' : 'Choisissez un service')
        return
      }
      setPage(2)
      return
    }
    if (page === 2) {
      const b = Number(budget)
      if (!Number.isFinite(b) || b < minBudget) {
        setError(locale === 'en' ? `Minimum budget: ${minBudget} €` : `Budget minimum : ${minBudget} €`)
        return
      }
      if (!guestsCount || Number(guestsCount) < 1) {
        setError(locale === 'en' ? 'Guests required' : 'Nombre de convives requis')
        return
      }
      if (!city || !postalCode) {
        setError(locale === 'en' ? 'Address required' : 'Adresse requise')
        return
      }
      if (serviceType === 'repas_domicile' && !mealTime) {
        setError(locale === 'en' ? 'Meal time required' : 'Moment du repas requis')
        return
      }
      if (serviceType !== 'mise_en_demeure' && !bookingDate) {
        setError(locale === 'en' ? 'Date required' : 'Date requise')
        return
      }
      setPage(3)
    }
  }

  const ensureAuth = async (): Promise<boolean> => {
    const supabase = createClient()
    if (userId) return true
    if (!email.trim() || !password) {
      setError(locale === 'en' ? 'Email and password required' : 'Email et mot de passe requis')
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
      setError(locale === 'en' ? 'Name and phone required' : 'Nom et téléphone requis')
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

      const { firstName, lastName } = splitFullNameForBooking(fullName)
      const res = await fetch('/api/bookings/global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceType,
          budget: Number(budget),
          guestsCount: Number(guestsCount),
          firstName: firstName || fullName.split(' ')[0] || 'Client',
          lastName: lastName || fullName.split(' ').slice(1).join(' ') || '',
          phone: phone.trim(),
          city,
          postalCode,
          fullAddress: fullAddress || eventAddress || `${city} ${postalCode}`,
          eventLatitude,
          eventLongitude,
          bookingDate: bookingDate || null,
          mealTime: mealTime || null,
          notes,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Erreur')
        return
      }
      router.push(data.matched > 0 ? '/dashboard?global=1' : '/dashboard?global=0')
    } catch (e: any) {
      setError(e?.message || 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold text-black">
        {locale === 'en' ? 'Find your chef' : 'Trouver votre chef'}
      </h1>
      <p className="mb-2 text-sm text-neutral-600">
        {locale === 'en'
          ? 'Tell us about your event — we match you with up to 3 chefs.'
          : 'Décrivez votre événement — nous sélectionnons jusqu’à 3 chefs.'}
      </p>
      <p className="mb-6 text-xs font-medium uppercase tracking-wide text-neutral-500">{stepLabel}</p>

      <div className="space-y-4">
        {page === 1 && (
          <div className="space-y-3">
            {SERVICES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setServiceType(s.id)}
                className={`w-full rounded-xl border-2 px-4 py-4 text-left transition ${
                  serviceType === s.id
                    ? 'border-[#FBCF03] bg-[#FBCF03]/15'
                    : 'border-neutral-200 bg-white hover:border-neutral-300'
                }`}
              >
                <span className="font-semibold text-black">
                  {locale === 'en' ? s.labelEn : s.labelFr}
                </span>
              </button>
            ))}
          </div>
        )}

        {page === 2 && serviceType && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {locale === 'en' ? 'Max budget' : 'Budget maximum'} (
                {SERVICES.find((s) => s.id === serviceType)?.unitFr}) *
              </label>
              <Input
                type="number"
                min={minBudget}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder={`≥ ${minBudget}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                {locale === 'en' ? 'Guests' : 'Convives'} *
              </label>
              <Input
                type="number"
                min={1}
                value={guestsCount}
                onChange={(e) => setGuestsCount(e.target.value)}
              />
            </div>
            {serviceType !== 'mise_en_demeure' && (
              <div>
                <label className="mb-1 block text-sm font-medium">Date *</label>
                <Input
                  type="date"
                  min={getMinBookingDate()}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>
            )}
            {serviceType === 'repas_domicile' && (
              <div className="flex gap-2">
                {(['dejeuner', 'diner'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMealTime(m)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
                      mealTime === m ? 'border-[#FBCF03] bg-[#FBCF03]/20' : 'border-neutral-200'
                    }`}
                  >
                    {m === 'dejeuner'
                      ? locale === 'en'
                        ? 'Lunch'
                        : 'Déjeuner'
                      : locale === 'en'
                        ? 'Dinner'
                        : 'Dîner'}
                  </button>
                ))}
              </div>
            )}
            <EventAddressAutocomplete
              label={`${locale === 'en' ? 'Event address' : 'Adresse de l’événement'} *`}
              placeholder={locale === 'en' ? 'City or street' : 'Ville ou adresse'}
              value={eventAddress}
              locale={locale}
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
              <label className="mb-1 block text-sm font-medium">
                {locale === 'en' ? 'Note' : 'Note'}
              </label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </div>
          </div>
        )}

        {page === 3 && (
          <div className="space-y-4">
            {!userId && (
              <>
                <div className="flex gap-2 text-sm">
                  <button
                    type="button"
                    className={mode === 'signup' ? 'font-bold underline' : ''}
                    onClick={() => setMode('signup')}
                  >
                    {locale === 'en' ? 'Create account' : 'Créer un compte'}
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    className={mode === 'signin' ? 'font-bold underline' : ''}
                    onClick={() => setMode('signin')}
                  >
                    {locale === 'en' ? 'Sign in' : 'Connexion'}
                  </button>
                </div>
                {mode === 'signup' && (
                  <>
                    <Input
                      placeholder={locale === 'en' ? 'Full name' : 'Nom complet'}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <Input
                      placeholder={locale === 'en' ? 'Phone' : 'Téléphone'}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </>
                )}
                {mode === 'signin' && (
                  <Input
                    placeholder={locale === 'en' ? 'Phone (for booking)' : 'Téléphone (réservation)'}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                )}
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder={locale === 'en' ? 'Password' : 'Mot de passe'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </>
            )}
            {userId && (
              <>
                <p className="text-sm text-neutral-600">
                  {locale === 'en' ? 'Signed in as' : 'Connecté :'} {email}
                </p>
                <Input
                  placeholder={locale === 'en' ? 'Full name' : 'Nom complet'}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <Input
                  placeholder={locale === 'en' ? 'Phone' : 'Téléphone'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </>
            )}
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
              <p className="font-semibold">
                {SERVICES.find((s) => s.id === serviceType)?.[locale === 'en' ? 'labelEn' : 'labelFr']}
              </p>
              <p>
                {budget} € · {guestsCount} {locale === 'en' ? 'guests' : 'convives'} · {city}
              </p>
              <p className="mt-2 text-xs text-neutral-500">
                {locale === 'en'
                  ? 'No chef name yet — we contact matching chefs for you.'
                  : 'Pas de chef nommé — nous contactons les profils adaptés.'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <div className="flex gap-3 pt-2">
          {page > 1 && (
            <Button type="button" variant="secondary" onClick={() => setPage((p) => p - 1)}>
              {locale === 'en' ? 'Back' : 'Retour'}
            </Button>
          )}
          {page < 3 ? (
            <Button type="button" onClick={goNext} className="flex-1">
              {locale === 'en' ? 'Continue' : 'Continuer'}
            </Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={submitting} className="flex-1">
              {submitting ? '…' : locale === 'en' ? 'Send request' : 'Envoyer la demande'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
