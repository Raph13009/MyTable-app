'use client'

import { ArrowRight, ChefHat, Inbox, MessageSquare, RotateCcw } from 'lucide-react'
import { adminKeys, fetchExhausted, fetchOverview } from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import { formatDelta, relativeTime, statusMeta } from '@/lib/admin/format'
import type { AdminSection } from './AdminShell'
import { ActivityAreaChart } from './charts'
import { Avatar, Badge, Card, EmptyState, ErrorState, PageHeader, SectionTitle, Skeleton, cx } from './ui'

function Delta({ value }: { value: number | null }) {
  const label = formatDelta(value)
  if (!label) return <span className="text-xs text-[#8792A2]">—</span>
  return (
    <span
      className={cx(
        'text-xs font-medium tabular-nums',
        value! > 0 ? 'text-emerald-600' : value! < 0 ? 'text-red-600' : 'text-[#8792A2]'
      )}
    >
      {label}
    </span>
  )
}

function StatCard({
  label,
  value,
  delta,
  hint,
  onClick,
  highlight,
}: {
  label: string
  value: number | string
  delta?: number | null
  hint?: string
  onClick?: () => void
  highlight?: boolean
}) {
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cx(
        'rounded-xl border bg-white p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition',
        highlight ? 'border-[#FBCF03] bg-[#FFFBE6]' : 'border-[#E3E8EE]',
        onClick && 'hover:border-[#C1C9D2]'
      )}
    >
      <p className="text-sm text-[#697386]">{label}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums tracking-tight text-[#0A2540]">{value}</span>
        {delta !== undefined && <Delta value={delta} />}
      </div>
      {hint && <p className="mt-1 text-xs text-[#8792A2]">{hint}</p>}
    </Wrapper>
  )
}

export default function AdminOverview({ onNavigate }: { onNavigate: (section: AdminSection) => void }) {
  const overview = useAdminQuery(adminKeys.overview, fetchOverview)
  const exhausted = useAdminQuery(adminKeys.exhausted, fetchExhausted, { ttl: 15_000 })

  const data = overview.data
  const toReprise = (exhausted.data?.bookings ?? []).filter((b) => !b.alreadyReassigned)
  const toRepriseCount = exhausted.data?.count ?? toReprise.length
  const pending = data?.statusDistribution.find((s) => s.status === 'pending')?.count ?? 0

  return (
    <div>
      <PageHeader title="Aperçu" description="Activité des 7 derniers jours et actions à traiter." />

      {overview.error && !data ? (
        <Card>
          <ErrorState message={overview.error} onRetry={() => void overview.refetch()} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {data ? (
              <>
                <StatCard label="Demandes" value={data.kpis.requests} delta={data.kpis.requestsDelta} hint="vs semaine précédente" />
                <StatCard
                  label="Conversations en cours"
                  value={data.kpis.ongoingAcceptedConversations}
                  delta={data.kpis.ongoingAcceptedDelta}
                  hint="vs semaine précédente"
                />
                <StatCard label="Messages" value={data.kpis.messages} delta={data.kpis.messagesDelta} hint="vs semaine précédente" />
              </>
            ) : (
              [0, 1, 2].map((i) => <Skeleton key={i} className="h-[108px] rounded-xl" />)
            )}
            {exhausted.data ? (
              <StatCard
                label="À reprendre"
                value={toRepriseCount}
                hint={toRepriseCount > 0 ? 'Voir la file de reprise' : 'Rien en attente'}
                highlight={toRepriseCount > 0}
                onClick={() => onNavigate('reassign')}
              />
            ) : (
              <Skeleton className="h-[108px] rounded-xl" />
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <SectionTitle
                aside={
                  <button
                    type="button"
                    onClick={() => onNavigate('analytics')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#425466] hover:text-[#0A2540]"
                  >
                    Détails <ArrowRight className="h-3 w-3" />
                  </button>
                }
              >
                Activité
              </SectionTitle>
              <div className="px-5 pb-5">
                {data ? (
                  <>
                    <div className="flex items-center gap-4 pb-2 text-xs text-[#697386]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#E0B800]" /> Demandes
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-blue-500" /> Messages
                      </span>
                    </div>
                    <ActivityAreaChart buckets={data.activityBuckets} height={190} compact />
                  </>
                ) : (
                  <Skeleton className="h-[220px] w-full" />
                )}
              </div>
            </Card>

            <Card>
              <SectionTitle>Statuts des demandes</SectionTitle>
              <div className="space-y-3 px-5 pb-5">
                {!data ? (
                  [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)
                ) : data.statusDistribution.length === 0 ? (
                  <p className="text-sm text-[#697386]">Aucune demande cette semaine.</p>
                ) : (
                  (() => {
                    const total = data.statusDistribution.reduce((s, x) => s + x.count, 0) || 1
                    return data.statusDistribution.map((item) => {
                      const meta = statusMeta(item.status)
                      return (
                        <div key={item.status}>
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            <span className="tabular-nums text-[#425466]">{item.count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#EEF1F5]">
                            <div
                              className="h-1.5 rounded-full bg-[#0A2540]/70"
                              style={{ width: `${Math.max((item.count / total) * 100, 3)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })
                  })()
                )}
                {data && pending > 0 && (
                  <p className="pt-1 text-xs text-[#8792A2]">{pending} en attente de réponse chef</p>
                )}
              </div>
            </Card>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <SectionTitle
                aside={
                  <button
                    type="button"
                    onClick={() => onNavigate('reassign')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#425466] hover:text-[#0A2540]"
                  >
                    Tout voir <ArrowRight className="h-3 w-3" />
                  </button>
                }
              >
                À reprendre
              </SectionTitle>
              {!exhausted.data ? (
                <div className="space-y-3 px-5 pb-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : toRepriseCount === 0 ? (
                <EmptyState icon={<Inbox className="h-5 w-5" />} title="Tout est traité" description="Aucune demande expirée ou refusée à reprendre." />
              ) : (
                <ul className="divide-y divide-[#EEF1F5]">
                  {toReprise.slice(0, 5).map((b) => {
                    const meta = statusMeta(b.status)
                    return (
                      <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#0A2540]">
                            {b.first_name} {b.last_name}
                          </p>
                          <p className="truncate text-xs text-[#697386]">
                            {b.city} · {b.guests_count} pers.
                            {b.chefName ? ` · ex. ${b.chefName}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          <span className="text-[11px] text-[#8792A2]">{relativeTime(b.updated_at)}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle
                aside={
                  <button
                    type="button"
                    onClick={() => onNavigate('chefs')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#425466] hover:text-[#0A2540]"
                  >
                    Tous les chefs <ArrowRight className="h-3 w-3" />
                  </button>
                }
              >
                Chefs les plus sollicités
              </SectionTitle>
              {!data ? (
                <div className="space-y-3 px-5 pb-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : data.topChefs.length === 0 ? (
                <EmptyState icon={<ChefHat className="h-5 w-5" />} title="Pas encore de données" description="Aucune demande cette semaine." />
              ) : (
                <ul className="divide-y divide-[#EEF1F5]">
                  {data.topChefs.map((chef, i) => (
                    <li key={chef.chefId} className="flex items-center gap-3 px-5 py-3">
                      <span className="w-4 text-sm font-semibold text-[#8792A2]">{i + 1}</span>
                      <Avatar name={chef.name} src={chef.profilePicture} size={32} />
                      <p className="min-w-0 flex-1 truncate text-sm font-medium text-[#0A2540]">{chef.name}</p>
                      <span className="text-sm tabular-nums text-[#425466]">
                        {chef.requestCount} demande{chef.requestCount > 1 ? 's' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { id: 'conversations' as const, label: 'Conversations', desc: 'Suivre les échanges chef / client', icon: MessageSquare },
              { id: 'reassign' as const, label: 'Reprise manuelle', desc: 'Relancer une demande avec 1–2 chefs', icon: RotateCcw },
              { id: 'chefs' as const, label: 'Gérer les chefs', desc: 'Fiches, menus et liens de réservation', icon: ChefHat },
            ].map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onNavigate(action.id)}
                className="group flex items-center gap-3 rounded-xl border border-[#E3E8EE] bg-white p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-[#C1C9D2]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF6CC] text-[#7A5B00]">
                  <action.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[#0A2540]">{action.label}</span>
                  <span className="block truncate text-xs text-[#697386]">{action.desc}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-[#8792A2] transition group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
