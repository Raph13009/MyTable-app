'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, CalendarDays, Minus } from 'lucide-react'
import { adminKeys, fetchAnalytics, type OverviewData } from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import { statusMeta } from '@/lib/admin/format'
import { Avatar, Button, Card, ErrorState, PageHeader, Skeleton, cx } from './ui'
import { ActivityAreaChart, CHART_COLORS, Sparkline, StatusDonut, type SeriesKey } from './charts'

type Period = 'day' | 'week' | 'month' | 'all' | 'custom'

const PERIODS: Array<{ key: Period; label: string }> = [
  { key: 'day', label: 'Jour' },
  { key: 'week', label: 'Semaine' },
  { key: 'month', label: 'Mois' },
  { key: 'all', label: 'Global' },
  { key: 'custom', label: 'Personnalisé' },
]

const STATUS_COLORS: Record<string, string> = {
  pending: '#F5C400',
  accepted: '#3B82F6',
  validated_by_client: '#0EA5E9',
  completed: '#10B981',
  expired: '#F97316',
  refused: '#94A3B8',
  cancelled: '#CBD5E1',
}

const COMPARE_LABEL: Record<string, string> = {
  day: 'vs hier',
  week: 'vs semaine précédente',
  month: 'vs mois précédent',
  custom: 'vs période précédente',
}

const SERIES_OPTIONS: Array<{ key: SeriesKey; label: string; color: string }> = [
  { key: 'requests', label: 'Demandes', color: CHART_COLORS.requests },
  { key: 'messages', label: 'Messages', color: CHART_COLORS.messages },
]

const inputDate = (iso: string) => new Date(iso).toISOString().slice(0, 10)

function rangeLabel(startIso: string, endIso: string) {
  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  return `${fmt.format(new Date(startIso))} – ${fmt.format(new Date(endIso))}`
}

function DeltaPill({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-[#8792A2]">n/a</span>
  const up = value > 0
  const flat = value === 0
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cx(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
        flat ? 'bg-[#EEF1F5] text-[#697386]' : up ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      )}
    >
      <Icon className="h-3 w-3" />
      {Math.abs(value)}%
    </span>
  )
}

function KpiCard({
  label,
  value,
  delta,
  compare,
  spark,
  sparkColor,
}: {
  label: string
  value: string | number
  delta?: number | null
  compare?: string
  spark?: number[]
  sparkColor?: string
}) {
  return (
    <Card className="flex flex-col justify-between p-5">
      <div>
        <p className="text-sm text-[#697386]">{label}</p>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="text-3xl font-semibold tabular-nums tracking-tight text-[#0A2540]">{value}</span>
          {delta !== undefined && <DeltaPill value={delta} />}
        </div>
        {compare && <p className="mt-1 text-xs text-[#8792A2]">{compare}</p>}
      </div>
      {spark && spark.length > 1 && (
        <div className="-mx-1 mt-3">
          <Sparkline values={spark} color={sparkColor} />
        </div>
      )}
    </Card>
  )
}

function Insight({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-[#697386]">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold text-[#0A2540]">{value}</p>
      {hint && <p className="truncate text-xs text-[#8792A2]">{hint}</p>}
    </div>
  )
}

export default function AdminAnalytics() {
  const [period, setPeriod] = useState<Period>('week')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [appliedStart, setAppliedStart] = useState('')
  const [appliedEnd, setAppliedEnd] = useState('')
  const [formError, setFormError] = useState('')
  const [visibleSeries, setVisibleSeries] = useState<SeriesKey[]>(['requests', 'messages'])

  const customReady = period !== 'custom' || Boolean(appliedStart && appliedEnd)
  const key = customReady ? adminKeys.analytics(period, appliedStart, appliedEnd) : null
  const query = useAdminQuery<OverviewData>(key, () => fetchAnalytics(period, appliedStart, appliedEnd))
  const data = query.data

  // Pré-remplit la plage personnalisée avec la plage courante, une seule fois.
  useEffect(() => {
    if (data && !customStart && !customEnd) {
      setCustomStart(inputDate(data.dateRange.start))
      setCustomEnd(inputDate(data.dateRange.end))
      setAppliedStart(inputDate(data.dateRange.start))
      setAppliedEnd(inputDate(data.dateRange.end))
    }
  }, [data, customStart, customEnd])

  // Rafraîchissement automatique toutes les 60 s, sans masquer les données affichées.
  const { refetch } = query
  useEffect(() => {
    if (!key) return
    const interval = window.setInterval(() => {
      if (!document.hidden) void refetch()
    }, 60_000)
    return () => window.clearInterval(interval)
  }, [key, refetch])

  const derived = useMemo(() => {
    if (!data) return null
    const counts = Object.fromEntries(data.statusDistribution.map((s) => [s.status, s.count])) as Record<string, number>
    const total = data.statusDistribution.reduce((sum, s) => sum + s.count, 0)
    const accepted = (counts.accepted ?? 0) + (counts.validated_by_client ?? 0) + (counts.completed ?? 0)
    const peak = data.activityBuckets.reduce(
      (best, b) => (b.requests > best.requests ? b : best),
      data.activityBuckets[0] ?? { label: '—', requests: 0, messages: 0, key: '' }
    )
    return {
      total,
      acceptance: total > 0 ? Math.round((accepted / total) * 100) : null,
      peak,
      messagesPerRequest: data.kpis.requests > 0 ? (data.kpis.messages / data.kpis.requests).toFixed(1) : '—',
      slices: data.statusDistribution.map((s) => ({
        status: s.status,
        label: statusMeta(s.status).label,
        value: s.count,
        color: STATUS_COLORS[s.status] ?? '#94A3B8',
      })),
    }
  }, [data])

  const toggleSeries = (series: SeriesKey) =>
    setVisibleSeries((prev) =>
      prev.includes(series) ? (prev.length > 1 ? prev.filter((s) => s !== series) : prev) : [...prev, series]
    )

  const applyCustom = () => {
    if (!customStart || !customEnd) return setFormError('Renseignez une date de début et une date de fin.')
    if (customStart > customEnd) return setFormError('La date de début doit précéder la date de fin.')
    setFormError('')
    setAppliedStart(customStart)
    setAppliedEnd(customEnd)
  }

  const header = (
    <PageHeader
      title="Analytics"
      description={
        data
          ? `${rangeLabel(data.dateRange.start, data.dateRange.end)} · mis à jour à ${new Date(data.generatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
          : 'Demandes, messages et performance des chefs'
      }
      actions={
        <div className="inline-flex rounded-lg border border-[#D5DBE1] bg-white p-0.5 shadow-sm">
          {PERIODS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setFormError('')
                setPeriod(item.key)
              }}
              className={cx(
                'h-8 rounded-md px-3 text-sm font-medium transition',
                period === item.key ? 'bg-[#0A2540] text-white shadow-sm' : 'text-[#425466] hover:text-[#0A2540]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    />
  )

  const customPicker = period === 'custom' && (
    <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      <CalendarDays className="hidden h-5 w-5 shrink-0 self-center text-[#8792A2] sm:block" />
      <label className="flex-1 text-sm text-[#425466]">
        Début
        <input
          type="date"
          value={customStart}
          onChange={(e) => setCustomStart(e.target.value)}
          className="mt-1 h-9 w-full rounded-lg border border-[#D5DBE1] px-3 text-sm outline-none focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
        />
      </label>
      <label className="flex-1 text-sm text-[#425466]">
        Fin
        <input
          type="date"
          value={customEnd}
          onChange={(e) => setCustomEnd(e.target.value)}
          className="mt-1 h-9 w-full rounded-lg border border-[#D5DBE1] px-3 text-sm outline-none focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
        />
      </label>
      <Button variant="primary" onClick={applyCustom}>
        Appliquer
      </Button>
      {formError && <p className="text-sm text-red-600 sm:basis-full">{formError}</p>}
    </Card>
  )

  if (!data || !derived) {
    return (
      <div>
        {header}
        {customPicker}
        {query.error ? (
          <Card>
            <ErrorState message={query.error} onRetry={() => void query.refetch()} />
          </Card>
        ) : period === 'custom' && !customReady ? (
          <p className="rounded-lg bg-[#F6F8FA] px-4 py-3 text-sm text-[#697386]">Choisissez une plage puis appliquez-la.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[148px] rounded-xl" />
              ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
              <Skeleton className="h-[380px] rounded-xl xl:col-span-2" />
              <Skeleton className="h-[380px] rounded-xl" />
            </div>
          </div>
        )}
      </div>
    )
  }

  const compare = COMPARE_LABEL[data.period]
  const maxChef = Math.max(...data.topChefs.map((c) => c.requestCount), 1)
  const requestsSpark = data.activityBuckets.map((b) => b.requests)
  const messagesSpark = data.activityBuckets.map((b) => b.messages)

  return (
    <div>
      {header}
      {customPicker}
      {query.error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{query.error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Demandes"
          value={data.kpis.requests}
          delta={data.kpis.requestsDelta}
          compare={compare}
          spark={requestsSpark}
          sparkColor={CHART_COLORS.requestsStroke}
        />
        <KpiCard
          label="Conversations en cours"
          value={data.kpis.ongoingAcceptedConversations}
          delta={data.kpis.ongoingAcceptedDelta}
          compare={compare}
        />
        <KpiCard
          label="Messages"
          value={data.kpis.messages}
          delta={data.kpis.messagesDelta}
          compare={compare}
          spark={messagesSpark}
          sparkColor={CHART_COLORS.messages}
        />
        <KpiCard
          label="Taux d’acceptation"
          value={derived.acceptance === null ? '—' : `${derived.acceptance}%`}
          compare="demandes acceptées ou terminées"
        />
      </div>

      {data.byFormType && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(
            [
              { key: 'individual' as const, label: 'Tunnel individuel', hint: 'demandes /book/[chef]' },
              { key: 'global' as const, label: 'Formulaires globaux', hint: 'lignes marquées [[mt:global]]' },
            ] as const
          ).map((row) => {
            const stats = data.byFormType![row.key]
            const rate =
              stats.requests > 0 ? Math.round((stats.completed / stats.requests) * 100) : null
            return (
              <Card key={row.key} className="p-5">
                <p className="text-sm text-[#697386]">{row.label}</p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-2xl font-semibold tabular-nums text-[#0A2540]">{stats.requests}</span>
                  <span className="text-sm text-[#8792A2]">demandes</span>
                </div>
                <p className="mt-1 text-sm text-[#425466]">
                  {stats.completed} finalisées
                  {rate !== null ? ` · ${rate}%` : ''}
                </p>
                <p className="mt-1 text-xs text-[#8792A2]">{row.hint}</p>
              </Card>
            )
          })}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#0A2540]">Volume d’activité</h3>
              <p className="mt-0.5 text-xs text-[#697386]">Survolez le graphique pour le détail</p>
            </div>
            <div className="flex gap-1.5">
              {SERIES_OPTIONS.map((option) => {
                const on = visibleSeries.includes(option.key)
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => toggleSeries(option.key)}
                    className={cx(
                      'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset transition',
                      on ? 'bg-white text-[#0A2540] ring-[#C1C9D2]' : 'bg-[#F6F8FA] text-[#8792A2] ring-transparent'
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: on ? option.color : '#C1C9D2' }}
                    />
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="mt-4">
            <ActivityAreaChart buckets={data.activityBuckets} series={visibleSeries} height={300} />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#EEF1F5] pt-4 sm:grid-cols-3">
            <Insight
              label="Pic d’activité"
              value={derived.peak.requests > 0 ? derived.peak.label : '—'}
              hint={derived.peak.requests > 0 ? `${derived.peak.requests} demande${derived.peak.requests > 1 ? 's' : ''}` : undefined}
            />
            <Insight label="Messages par demande" value={derived.messagesPerRequest} hint="engagement moyen" />
            <Insight label="Demandes analysées" value={String(derived.total)} hint="toutes statuts confondus" />
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-[#0A2540]">Répartition des statuts</h3>
          <div className="mt-4 flex flex-col items-center gap-5">
            <StatusDonut data={derived.slices} centerLabel="demandes" />
            <div className="w-full space-y-2">
              {derived.slices.length === 0 ? (
                <p className="text-center text-sm text-[#697386]">Aucune donnée sur cette période</p>
              ) : (
                derived.slices.map((slice) => {
                  const percent = derived.total > 0 ? Math.round((slice.value / derived.total) * 100) : 0
                  return (
                    <div key={slice.status} className="flex items-center gap-2 text-sm">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
                      <span className="flex-1 text-[#425466]">{slice.label}</span>
                      <span className="font-medium tabular-nums text-[#0A2540]">{slice.value}</span>
                      <span className="w-10 text-right text-xs tabular-nums text-[#8792A2]">{percent}%</span>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0A2540]">Chefs les plus sollicités</h3>
          <span className="text-xs text-[#8792A2]">par nombre de demandes</span>
        </div>
        {data.topChefs.length === 0 ? (
          <p className="mt-6 pb-2 text-center text-sm text-[#697386]">Aucun chef sur cette période.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {data.topChefs.map((chef, index) => (
              <li key={chef.chefId} className="flex items-center gap-4">
                <span className="w-5 text-center text-sm font-semibold text-[#8792A2]">{index + 1}</span>
                <Avatar name={chef.name} src={chef.profilePicture} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-[#0A2540]">{chef.name}</p>
                    <p className="text-sm font-semibold tabular-nums text-[#0A2540]">
                      {chef.requestCount}{' '}
                      <span className="font-normal text-[#8792A2]">demande{chef.requestCount > 1 ? 's' : ''}</span>
                    </p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EEF1F5]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FBCF03] to-[#F5B800] transition-all duration-500"
                      style={{ width: `${Math.max((chef.requestCount / maxChef) * 100, 6)}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
