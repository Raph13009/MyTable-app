'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  adminKeys,
  fetchChefs,
  fetchConversationsPage,
  fetchEmails,
  fetchExhausted,
  fetchOverview,
} from '@/lib/admin/data'
import { clearAdminCache, invalidateQuery, prefetchQuery, refreshActiveQueries } from '@/lib/admin/cache'
import AdminShell, { type AdminSection } from '@/components/admin/AdminShell'
import { Button, ToastProvider } from '@/components/admin/ui'
import AdminOverview from '@/components/admin/AdminOverview'
import AdminMessaging from '@/components/admin/AdminMessaging'
import AdminChefs from '@/components/admin/AdminChefs'
import AdminAnalytics from '@/components/admin/AdminAnalytics'
import AdminEmails from '@/components/admin/AdminEmails'
import AdminEmailSequences from '@/components/admin/AdminEmailSequences'
import AdminReassign from '@/components/admin/AdminReassign'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'

const SECTIONS: AdminSection[] = [
  'overview',
  'conversations',
  'chefs',
  'reassign',
  'emails',
  'emailSequences',
  'analytics',
]

function sectionFromUrl(): AdminSection {
  const raw = new URLSearchParams(window.location.search).get('section')
  if (raw === 'messaging') return 'conversations' // ancien nom (liens existants)
  return SECTIONS.includes(raw as AdminSection) ? (raw as AdminSection) : 'overview'
}

function LoginScreen({
  onSubmit,
  error,
  loading,
}: {
  onSubmit: (email: string, password: string) => void
  error: string
  loading: boolean
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8FA] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo-cercle.png" alt="MyTable" width={48} height={48} className="mb-4 h-12 w-12 rounded-full" priority />
          <h1 className="text-xl font-semibold tracking-tight text-[#0A2540]">Administration MyTable</h1>
          <p className="mt-1 text-sm text-[#697386]">Connectez-vous pour continuer</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(email, password)
          }}
          className="space-y-4 rounded-xl border border-[#E3E8EE] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          <label className="block text-sm font-medium text-[#0A2540]">
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="vous@mytable.fr"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#D5DBE1] px-3 text-sm outline-none transition focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
            />
          </label>
          <label className="block text-sm font-medium text-[#0A2540]">
            Mot de passe
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#D5DBE1] px-3 text-sm outline-none transition focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
            />
          </label>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}
          <Button type="submit" variant="primary" loading={loading} className="h-10 w-full">
            Se connecter
          </Button>
        </form>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const router = useRouter()
  const supabase = createClient()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isChecking, setIsChecking] = useState(true)
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [section, setSection] = useState<AdminSection>('overview')
  const [visited, setVisited] = useState<Set<AdminSection>>(new Set(['overview']))
  const [refreshing, setRefreshing] = useState(false)

  const goTo = useCallback((next: AdminSection) => {
    setSection(next)
    setVisited((prev) => (prev.has(next) ? prev : new Set(prev).add(next)))
    window.history.replaceState(null, '', next === 'overview' ? '/admin' : `/admin?section=${next}`)
    window.scrollTo({ top: 0 })
  }, [])

  const verifyAuth = useCallback(async () => {
    try {
      // Lecture locale de la session = affichage immédiat ; la vraie vérif serveur se fait en arrière-plan
      // (et chaque route /api/admin/* revérifie l'identité de toute façon).
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (session?.user?.id === ADMIN_UID) {
        setIsAuthenticated(true)
        setIsChecking(false)
        void supabase.auth.getUser().then(async ({ data }) => {
          if (data.user?.id !== ADMIN_UID) {
            await supabase.auth.signOut()
            clearAdminCache()
            setIsAuthenticated(false)
          }
        })
        return
      }
      if (session?.user) await supabase.auth.signOut()
      setIsAuthenticated(false)
    } catch (e) {
      console.error('Error checking auth:', e)
      setIsAuthenticated(false)
    } finally {
      setIsChecking(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const initial = sectionFromUrl()
    setSection(initial)
    setVisited(new Set<AdminSection>(['overview', initial]))
    // Les données ont pu changer ailleurs (ex. formulaire chef) : on revalide en arrière-plan.
    invalidateQuery(adminKeys.chefs)
    invalidateQuery(adminKeys.exhausted)

    void verifyAuth()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setIsAuthenticated(false)
    })
    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Réchauffe le cache dès que l’admin est connecté : les onglets s’ouvrent instantanément.
  useEffect(() => {
    if (!isAuthenticated) return
    prefetchQuery(adminKeys.overview, fetchOverview)
    prefetchQuery(adminKeys.exhausted, fetchExhausted)
    prefetchQuery(adminKeys.chefs, fetchChefs)
    prefetchQuery(adminKeys.conversations(false, ''), () => fetchConversationsPage(false, '', 0))
    const idle = setTimeout(() => prefetchQuery(adminKeys.emails, fetchEmails), 1500)
    return () => clearTimeout(idle)
  }, [isAuthenticated])

  const handleLogin = async (email: string, password: string) => {
    setLoginError('')
    setLoginLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase().trim(),
        password,
      })
      if (error) throw error
      if (data.user?.id !== ADMIN_UID) {
        await supabase.auth.signOut()
        throw new Error('Accès non autorisé')
      }
      setIsAuthenticated(true)
    } catch (e: any) {
      setLoginError(e.message || 'E-mail ou mot de passe incorrect')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    clearAdminCache()
    setIsAuthenticated(false)
    router.push('/admin')
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    await refreshActiveQueries()
    setRefreshing(false)
  }

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#8792A2]" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <LoginScreen onSubmit={handleLogin} error={loginError} loading={loginLoading} />
  }

  // Les sections déjà visitées restent montées (masquées) : revenir sur un onglet est instantané.
  const pane = (id: AdminSection, node: React.ReactNode) =>
    visited.has(id) ? (
      <div key={id} hidden={section !== id}>
        {node}
      </div>
    ) : null

  return (
    <ToastProvider>
      <AdminShell
        section={section}
        onNavigate={goTo}
        onSignOut={handleLogout}
        onRefresh={handleRefresh}
        refreshing={refreshing}
      >
        {pane('overview', <AdminOverview onNavigate={goTo} />)}
        {pane('conversations', <AdminMessaging />)}
        {pane('chefs', <AdminChefs />)}
        {pane('reassign', <AdminReassign />)}
        {pane('emails', <AdminEmails />)}
        {pane('emailSequences', <AdminEmailSequences />)}
        {pane('analytics', <AdminAnalytics />)}
      </AdminShell>
    </ToastProvider>
  )
}
