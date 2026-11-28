'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type ExhaustedBooking = {
  id: string
  status: string
  first_name: string
  last_name: string
  email: string
  phone: string
  city: string
  guests_count: number
  booking_date: string | null
  service_type: string
  budget: number | null
  chefName: string | null
  alreadyReassigned: boolean
  updated_at: string
}

type ChefOption = { id: string; name: string; city: string | null }

export default function AdminReassign() {
  const [bookings, setBookings] = useState<ExhaustedBooking[]>([])
  const [chefs, setChefs] = useState<ChefOption[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const [selectedChefIds, setSelectedChefIds] = useState<string[]>([])
  const [chefQuery, setChefQuery] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/exhausted-bookings')
      const data = await res.json()
      if (res.ok) setBookings(data.bookings || [])
      const supabase = createClient()
      const { data: chefRows } = await supabase
        .from('chefs')
        .select('id, name, city')
        .eq('is_publicly_visible', true)
        .order('name')
      setChefs((chefRows as ChefOption[]) || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const toggleChef = (id: string) => {
    setSelectedChefIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 2) return prev
      return [...prev, id]
    })
  }

  const submit = async () => {
    if (!selectedBookingId || selectedChefIds.length < 1) return
    setSubmitting(true)
    setMessage('')
    try {
      const res = await fetch('/api/admin/reassign-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: selectedBookingId, chefIds: selectedChefIds }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage(data.error || 'Erreur')
        return
      }
      setMessage(
        `OK — ${data.matched} chef(s) contacté(s). Premier qui accepte = mise en relation.`
      )
      setSelectedBookingId(null)
      setSelectedChefIds([])
      await load()
    } catch (e: any) {
      setMessage(e.message || 'Erreur')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredChefs = chefs.filter((c) => {
    if (!chefQuery.trim()) return true
    const q = chefQuery.toLowerCase()
    return c.name.toLowerCase().includes(q) || (c.city || '').toLowerCase().includes(q)
  })

  if (loading) {
    return <p className="text-gray-500 py-8">Chargement…</p>
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-black">Reprise manuelle (#21)</h2>
        <p className="text-sm text-gray-600 mt-1">
          Demandes expirées / refusées. Après WhatsApp Camille, relier 1 ou 2 chefs. Ils
          reçoivent un mail ; le <strong>premier qui accepte dans l’app</strong> ouvre le chat
          client.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold uppercase text-gray-500">File à reprendre</h3>
          <div className="max-h-[28rem] space-y-2 overflow-y-auto">
            {bookings.length === 0 && (
              <p className="text-sm text-gray-400">Aucune demande épuisée</p>
            )}
            {bookings.map((b) => (
              <button
                key={b.id}
                type="button"
                disabled={b.alreadyReassigned}
                onClick={() => {
                  setSelectedBookingId(b.id)
                  setSelectedChefIds([])
                }}
                className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                  selectedBookingId === b.id
                    ? 'border-[#FBCF03] bg-[#FBCF03]/15'
                    : b.alreadyReassigned
                      ? 'border-gray-100 bg-gray-50 opacity-60'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">
                    {b.first_name} {b.last_name}
                  </span>
                  <span className="text-xs text-gray-500">{b.status}</span>
                </div>
                <p className="text-gray-600">
                  {b.city} · {b.guests_count} conv. · {b.service_type}
                  {b.chefName ? ` · ex. ${b.chefName}` : ''}
                </p>
                {b.alreadyReassigned && (
                  <p className="mt-1 text-xs font-medium text-green-700">Déjà reprise</p>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase text-gray-500">
            Chefs (max 2) {selectedChefIds.length > 0 && `· ${selectedChefIds.length}/2`}
          </h3>
          {!selectedBookingId ? (
            <p className="text-sm text-gray-400">Sélectionnez une demande</p>
          ) : (
            <>
              <input
                type="text"
                placeholder="Rechercher un chef…"
                value={chefQuery}
                onChange={(e) => setChefQuery(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-gray-100 p-2">
                {filteredChefs.map((c) => {
                  const on = selectedChefIds.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleChef(c.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                        on ? 'bg-[#FBCF03]/25 font-medium' : 'hover:bg-gray-50'
                      }`}
                    >
                      <span>{c.name}</span>
                      <span className="text-xs text-gray-500">{c.city}</span>
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                disabled={submitting || selectedChefIds.length < 1}
                onClick={submit}
                className="w-full rounded-xl bg-[#FBCF03] px-4 py-3 text-sm font-semibold text-black disabled:opacity-40"
              >
                {submitting ? 'Envoi…' : 'Mettre en lien & contacter'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
