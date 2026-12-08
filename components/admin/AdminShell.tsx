'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Image from 'next/image'
import {
  BarChart3,
  ChefHat,
  LayoutDashboard,
  LogOut,
  Mail,
  Mails,
  Menu,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react'
import { adminKeys, fetchExhausted } from '@/lib/admin/data'
import { useAdminQuery } from '@/lib/admin/cache'
import { cx } from './ui'

export type AdminSection =
  | 'overview'
  | 'conversations'
  | 'chefs'
  | 'reassign'
  | 'emails'
  | 'emailSequences'
  | 'analytics'

type NavItem = { id: AdminSection; label: string; icon: typeof LayoutDashboard }

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Pilotage',
    items: [
      { id: 'overview', label: 'Aperçu', icon: LayoutDashboard },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Opérations',
    items: [
      { id: 'conversations', label: 'Conversations', icon: MessageSquare },
      { id: 'reassign', label: 'Reprise', icon: RotateCcw },
      { id: 'chefs', label: 'Chefs', icon: ChefHat },
    ],
  },
  {
    title: 'Outils',
    items: [
      { id: 'emails', label: 'E-mails', icon: Mail },
      { id: 'emailSequences', label: 'Séquences e-mail', icon: Mails },
    ],
  },
]

export const SECTION_LABELS: Record<AdminSection, string> = {
  overview: 'Aperçu',
  analytics: 'Analytics',
  conversations: 'Conversations',
  reassign: 'Reprise',
  chefs: 'Chefs',
  emails: 'E-mails',
  emailSequences: 'Séquences e-mail',
}

function Sidebar({
  section,
  onNavigate,
  onSignOut,
  reassignCount,
}: {
  section: AdminSection
  onNavigate: (section: AdminSection) => void
  onSignOut: () => void
  reassignCount: number
}) {
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-[#E3E8EE] px-4">
        <Image
          src="/logo-cercle.png"
          alt="MyTable"
          width={28}
          height={28}
          className="h-7 w-7 rounded-full"
          priority
        />
        <span className="text-[15px] font-semibold tracking-tight text-[#0A2540]">MyTable</span>
        <span className="rounded-md bg-[#FFF6CC] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#7A5B00]">
          Admin
        </span>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#8792A2]">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.id === section
                const Icon = item.icon
                const badge = item.id === 'reassign' && reassignCount > 0 ? reassignCount : null
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={cx(
                        'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition',
                        active
                          ? 'bg-[#F6F8FA] text-[#0A2540]'
                          : 'text-[#425466] hover:bg-[#F6F8FA] hover:text-[#0A2540]'
                      )}
                    >
                      <Icon
                        className={cx('h-4 w-4', active ? 'text-[#0A2540]' : 'text-[#8792A2]')}
                      />
                      <span className="flex-1 text-left">{item.label}</span>
                      {badge !== null && (
                        <span className="rounded-full bg-[#FBCF03] px-1.5 text-[11px] font-semibold tabular-nums text-[#111]">
                          {badge}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E3E8EE] p-3">
        <button
          type="button"
          onClick={onSignOut}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-[#425466] transition hover:bg-[#F6F8FA] hover:text-[#0A2540]"
        >
          <LogOut className="h-4 w-4 text-[#8792A2]" />
          Déconnexion
        </button>
      </div>
    </div>
  )
}

export default function AdminShell({
  section,
  onNavigate,
  onSignOut,
  onRefresh,
  refreshing,
  children,
}: {
  section: AdminSection
  onNavigate: (section: AdminSection) => void
  onSignOut: () => void
  onRefresh: () => void
  refreshing: boolean
  children: ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { data: exhausted, refetch: refetchExhausted } = useAdminQuery(
    adminKeys.exhausted,
    fetchExhausted,
    { ttl: 15_000 }
  )
  const reassignCount = exhausted?.count ?? 0

  // Keep the badge fresh without a full page reload (expiry/refus happen via cron).
  useEffect(() => {
    const id = window.setInterval(() => {
      void refetchExhausted()
    }, 30_000)
    return () => window.clearInterval(id)
  }, [refetchExhausted])

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  const navigate = (next: AdminSection) => {
    setDrawerOpen(false)
    onNavigate(next)
  }

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0A2540]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#E3E8EE] lg:block">
        <Sidebar
          section={section}
          onNavigate={navigate}
          onSignOut={onSignOut}
          reassignCount={reassignCount}
        />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#0A2540]/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <Sidebar
              section={section}
              onNavigate={navigate}
              onSignOut={onSignOut}
              reassignCount={reassignCount}
            />
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[#E3E8EE] bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Ouvrir le menu"
            onClick={() => setDrawerOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#425466] hover:bg-[#EEF1F5] lg:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="min-w-0 flex-1 text-sm">
            <span className="hidden text-[#8792A2] sm:inline">Admin / </span>
            <span className="font-semibold text-[#0A2540]">{SECTION_LABELS[section]}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#425466] hover:bg-[#EEF1F5]"
          >
            <RefreshCw className={cx('h-4 w-4', refreshing && 'animate-spin')} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  )
}
