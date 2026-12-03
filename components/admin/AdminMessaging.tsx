'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessageSquare } from 'lucide-react'
import AdminDrawer from './AdminDrawer'
import { formatDateForDisplay } from '@/lib/dateUtils'
import {
  adminKeys,
  fetchConversationsPage,
  type AdminConversation,
  type ConversationsPage,
} from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import { effectiveStatus, relativeTime, statusMeta } from '@/lib/admin/format'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterTabs,
  PageHeader,
  SearchInput,
  SkeletonRows,
  cx,
  useDebounced,
} from './ui'

type Tab = 'active' | 'pending' | 'ongoing' | 'expired' | 'completed' | 'closed'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'active', label: 'Actives' },
  { id: 'pending', label: 'En attente' },
  { id: 'ongoing', label: 'En cours' },
  { id: 'expired', label: 'Expirées' },
  { id: 'completed', label: 'Confirmées' },
  { id: 'closed', label: 'Annulées' },
]

/** Les onglets d’historique interrogent l’API avec `include_expired`. */
const HISTORY_TABS = new Set<Tab>(['expired', 'completed', 'closed'])

function matchesTab(conv: AdminConversation, tab: Tab) {
  const status = effectiveStatus(conv.bookingRequest)
  if (tab === 'active') return status !== 'expired'
  if (tab === 'pending') return status === 'pending'
  if (tab === 'ongoing') return status === 'accepted' || status === 'validated_by_client'
  if (tab === 'expired') return status === 'expired'
  if (tab === 'completed') return status === 'completed'
  return status === 'cancelled' || status === 'refused'
}

export default function AdminMessaging() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('active')
  const [drawer, setDrawer] = useState<{ id: string; title: string } | null>(null)
  const [search, setSearch] = useState('')
  const q = useDebounced(search, 300).trim()
  const includeHistory = HISTORY_TABS.has(tab)
  const key = adminKeys.conversations(includeHistory, q)

  const { data: firstPage, error, refetch } = useAdminQuery(key, () =>
    fetchConversationsPage(includeHistory, q, 0)
  )

  // Garde la dernière liste affichée pendant qu’une nouvelle recherche charge (pas de flash vide).
  const lastPage = useRef<ConversationsPage | undefined>(undefined)
  if (firstPage) lastPage.current = firstPage
  const page = firstPage ?? lastPage.current
  const switching = !firstPage && Boolean(page)

  const [more, setMore] = useState<{ key: string; items: AdminConversation[]; hasMore: boolean } | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const extra = more?.key === key ? more : null

  const all = useMemo(() => {
    const seen = new Set<string>()
    return [...(page?.conversations ?? []), ...(extra?.items ?? [])].filter((c) => {
      if (seen.has(c.id)) return false
      seen.add(c.id)
      return true
    })
  }, [page, extra])

  const hasMore = extra ? extra.hasMore : Boolean(page?.pagination.hasMore)

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return all.filter((conv) => {
      if (!matchesTab(conv, tab)) return false
      if (!needle) return true
      const b = conv.bookingRequest
      return [b?.first_name, b?.last_name, b?.email, b?.chefName, b?.city].some((v) =>
        v?.toLowerCase().includes(needle)
      )
    })
  }, [all, tab, search])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const next = await fetchConversationsPage(includeHistory, q, all.length)
      setMore({
        key,
        items: [...(extra?.items ?? []), ...next.conversations],
        hasMore: next.pagination.hasMore,
      })
    } finally {
      setLoadingMore(false)
    }
  }

  const openFullScreen = () => {
    if (!drawer) return
    sessionStorage.setItem('from_admin', 'true')
    router.push(`/chat/${drawer.id}`)
  }

  return (
    <div>
      <PageHeader title="Conversations" description="Échanges entre clients et chefs." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs tabs={TABS} value={tab} onChange={setTab} />
        <SearchInput value={search} onChange={setSearch} placeholder="Client, chef, ville…" className="sm:w-72" />
      </div>

      <Card className="overflow-hidden">
        {!page && !error ? (
          <SkeletonRows rows={7} />
        ) : error && !page ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-5 w-5" />}
            title="Aucune conversation"
            description={
              search ? 'Aucun résultat pour cette recherche.' : 'Rien à afficher dans cette catégorie pour le moment.'
            }
          />
        ) : (
          <ul className={cx('divide-y divide-[#EEF1F5] transition-opacity', switching && 'opacity-50')}>
            {rows.map((conv) => {
              const b = conv.bookingRequest
              const status = statusMeta(effectiveStatus(b))
              const clientName = b ? `${b.first_name} ${b.last_name}`.trim() : 'Conversation sans demande'
              const details = b
                ? [
                    b.chefName ? `Chef ${b.chefName}` : null,
                    b.city,
                    `${b.guests_count} pers.`,
                    b.booking_date ? formatDateForDisplay(b.booking_date, 'fr-FR', { day: 'numeric', month: 'short' }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : ''
              return (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => setDrawer({ id: conv.id, title: clientName })}
                    className={cx(
                      'flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-[#FAFBFC]',
                      drawer?.id === conv.id && 'bg-[#FFFBE6]'
                    )}
                  >
                    <Avatar name={b?.chefName || clientName} src={b?.chefProfilePicture} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-[#0A2540]">{clientName}</p>
                      </div>
                      <p className="truncate text-xs text-[#697386]">{details}</p>
                      {conv.lastMessage && (
                        <p className="mt-0.5 truncate text-xs text-[#8792A2]">{conv.lastMessage.content}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <span className="text-[11px] text-[#8792A2]">
                        {relativeTime(conv.lastMessage?.created_at ?? conv.updated_at)}
                      </span>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {hasMore && rows.length > 0 && (
          <div className="border-t border-[#EEF1F5] p-3 text-center">
            <Button loading={loadingMore} onClick={() => void loadMore()}>
              Charger plus
            </Button>
          </div>
        )}
      </Card>

      <AdminDrawer
        open={Boolean(drawer)}
        title={drawer?.title ?? ''}
        path={drawer ? `/chat/${drawer.id}` : null}
        onClose={() => setDrawer(null)}
        onFullScreen={openFullScreen}
      />
    </div>
  )
}
