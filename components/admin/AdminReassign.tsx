'use client'

import { useMemo, useState } from 'react'
import { Check, Inbox, RotateCcw } from 'lucide-react'
import { adminKeys, fetchChefs, fetchExhausted, type ExhaustedBooking } from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import { relativeTime, statusMeta } from '@/lib/admin/format'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  SectionTitle,
  SkeletonRows,
  cx,
  useToast,
} from './ui'

const MAX_CHEFS = 2

export default function AdminReassign() {
  const toast = useToast()
  const bookingsQuery = useAdminQuery(adminKeys.exhausted, fetchExhausted, { ttl: 15_000 })
  const chefsQuery = useAdminQuery(adminKeys.chefs, fetchChefs)
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const [selectedChefIds, setSelectedChefIds] = useState<string[]>([])
  const [chefSearch, setChefSearch] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const bookings = bookingsQuery.data?.bookings ?? []
  const openCount = bookingsQuery.data?.count ?? bookings.filter((b) => !b.alreadyReassigned).length
  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null

  const chefs = useMemo(() => {
    const needle = chefSearch.trim().toLowerCase()
    return (chefsQuery.data ?? [])
      .filter((c) => c.is_publicly_visible)
      .filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.city || '').toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [chefsQuery.data, chefSearch])

  const selectBooking = (booking: ExhaustedBooking) => {
    setSelectedBookingId(booking.id)
    setSelectedChefIds([])
  }

  const toggleChef = (id: string) =>
    setSelectedChefIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      return prev.length >= MAX_CHEFS ? prev : [...prev, id]
    })

  const submit = async () => {
    if (!selectedBookingId || selectedChefIds.length < 1) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/reassign-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: selectedBookingId, chefIds: selectedChefIds }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur')
      toast(`${data.matched} chef(s) contacté(s) — le premier qui accepte ouvre le chat client`)
      setSelectedBookingId(null)
      setSelectedChefIds([])
      await bookingsQuery.refetch()
    } catch (e: any) {
      toast(e.message || 'Erreur', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Reprise manuelle"
        description="Demandes expirées ou refusées. Reliez 1 ou 2 chefs : ils reçoivent un e-mail, le premier qui accepte ouvre le chat client."
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <SectionTitle aside={<span className="text-xs text-[#8792A2]">{openCount} demande(s)</span>}>
            File à reprendre
          </SectionTitle>
          {bookingsQuery.loading ? (
            <SkeletonRows rows={5} />
          ) : bookingsQuery.error && !bookingsQuery.data ? (
            <ErrorState message={bookingsQuery.error} onRetry={() => void bookingsQuery.refetch()} />
          ) : bookings.length === 0 ? (
            <EmptyState icon={<Inbox className="h-5 w-5" />} title="Tout est traité" description="Aucune demande épuisée à reprendre." />
          ) : (
            <ul className="max-h-[34rem] divide-y divide-[#EEF1F5] overflow-y-auto border-t border-[#EEF1F5]">
              {bookings.map((b) => {
                const meta = statusMeta(b.status)
                const selected = selectedBookingId === b.id
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      disabled={b.alreadyReassigned}
                      onClick={() => selectBooking(b)}
                      className={cx(
                        'flex w-full items-center gap-3 px-5 py-3.5 text-left transition',
                        selected ? 'bg-[#FFFBE6]' : 'hover:bg-[#FAFBFC]',
                        b.alreadyReassigned && 'cursor-not-allowed opacity-50'
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                          selected ? 'border-[#E0B800] bg-[#FBCF03]' : 'border-[#D5DBE1] bg-white'
                        )}
                      >
                        {selected && <Check className="h-3 w-3 text-[#111]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#0A2540]">
                          {b.first_name} {b.last_name}
                        </p>
                        <p className="truncate text-xs text-[#697386]">
                          {b.city} · {b.guests_count} pers. · {b.service_type}
                          {b.chefName ? ` · ex. ${b.chefName}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {b.alreadyReassigned ? <Badge tone="success">Déjà reprise</Badge> : <Badge tone={meta.tone}>{meta.label}</Badge>}
                        <span className="text-[11px] text-[#8792A2]">{relativeTime(b.updated_at)}</span>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col overflow-hidden lg:sticky lg:top-20 lg:col-span-2 lg:self-start">
          <SectionTitle
            aside={
              <span className="text-xs tabular-nums text-[#8792A2]">
                {selectedChefIds.length}/{MAX_CHEFS}
              </span>
            }
          >
            Chefs à contacter
          </SectionTitle>
          {!selectedBooking ? (
            <EmptyState
              icon={<RotateCcw className="h-5 w-5" />}
              title="Sélectionnez une demande"
              description="Choisissez une demande à gauche pour désigner les chefs."
            />
          ) : (
            <div className="space-y-3 border-t border-[#EEF1F5] p-4">
              <p className="rounded-lg bg-[#F6F8FA] px-3 py-2 text-xs text-[#425466]">
                <span className="font-medium text-[#0A2540]">
                  {selectedBooking.first_name} {selectedBooking.last_name}
                </span>{' '}
                · {selectedBooking.city} · {selectedBooking.guests_count} pers.
              </p>
              <SearchInput value={chefSearch} onChange={setChefSearch} placeholder="Rechercher un chef…" />
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {chefsQuery.loading ? (
                  <SkeletonRows rows={3} />
                ) : chefs.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[#697386]">Aucun chef trouvé</p>
                ) : (
                  chefs.map((c) => {
                    const on = selectedChefIds.includes(c.id)
                    const locked = !on && selectedChefIds.length >= MAX_CHEFS
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={locked}
                        onClick={() => toggleChef(c.id)}
                        className={cx(
                          'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition disabled:opacity-40',
                          on ? 'bg-[#FFFBE6] ring-1 ring-[#FBCF03]' : 'hover:bg-[#F6F8FA]'
                        )}
                      >
                        <Avatar name={c.name} src={c.profile_picture} size={28} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-[#0A2540]">{c.name}</span>
                          <span className="block truncate text-xs text-[#697386]">{c.city || '—'}</span>
                        </span>
                        {on && <Check className="h-4 w-4 text-[#7A5B00]" />}
                      </button>
                    )
                  })
                )}
              </div>
              <Button
                variant="primary"
                className="h-10 w-full"
                loading={submitting}
                disabled={selectedChefIds.length < 1}
                onClick={() => void submit()}
              >
                Mettre en lien &amp; contacter
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
