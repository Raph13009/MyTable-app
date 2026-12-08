'use client'

import { createClient } from '@/lib/supabase/client'

export type AdminChef = {
  id: string
  slug: string
  name: string
  email: string
  phone: string | null
  city: string | null
  postal_code: string | null
  profile_picture: string | null
  is_publicly_visible: boolean
  created_at: string
  menuCount: number
}

export type AdminConversation = {
  id: string
  booking_request_id: string | null
  created_at: string
  updated_at: string
  bookingRequest: {
    id: string
    status: string
    created_at?: string
    first_name: string
    last_name: string
    email: string
    booking_date: string | null
    city: string
    guests_count: number
    chef_id: string
    chefName?: string | null
    chefProfilePicture?: string | null
  } | null
  lastMessage: { content: string; created_at: string; sender_email: string } | null
}

export type ConversationsPage = {
  conversations: AdminConversation[]
  pagination: { limit: number; offset: number; total: number; hasMore: boolean }
}

export type ExhaustedBooking = {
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

export type ExhaustedPayload = {
  bookings: ExhaustedBooking[]
  /** Total open reprise items (not capped by the list page size). */
  count: number
}

export type OverviewData = {
  generatedAt: string
  period: string
  dateRange: { start: string; end: string }
  kpis: {
    requests: number
    requestsDelta: number | null
    ongoingAcceptedConversations: number
    ongoingAcceptedDelta: number | null
    messages: number
    messagesDelta: number | null
  }
  statusDistribution: Array<{ status: string; count: number }>
  activityBuckets: Array<{ key: string; label: string; requests: number; messages: number }>
  topChefs: Array<{ chefId: string; name: string; profilePicture: string | null; requestCount: number }>
  byFormType?: {
    individual: { requests: number; completed: number }
    global: { requests: number; completed: number }
    unknown: { requests: number; completed: number }
  }
}

export type EmailRow = { email: string; role: 'client' | 'chef'; created_at: string | null }
export type EmailsPayload = { clients: EmailRow[]; chefs: EmailRow[] }

export const CONVERSATIONS_PAGE_SIZE = 40

export const adminKeys = {
  chefs: 'admin:chefs',
  exhausted: 'admin:exhausted',
  emails: 'admin:emails',
  emailFlowSuggestions: 'admin:email-flow-suggestions',
  overview: 'admin:analytics:week',
  analytics: (period: string, start = '', end = '') =>
    period === 'custom' ? `admin:analytics:custom:${start}:${end}` : `admin:analytics:${period}`,
  conversations: (includeHistory: boolean, q: string) =>
    `admin:conversations:${includeHistory ? 'history' : 'active'}:${q}`,
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || `Erreur ${res.status}`)
  return body as T
}

/** Une seule requête (menus comptés via la relation) au lieu d’un appel par chef. */
export async function fetchChefs(): Promise<AdminChef[]> {
  const supabase = createClient()
  const { data, error } = await (supabase.from('chefs') as any)
    .select(
      'id, slug, name, email, phone, city, postal_code, profile_picture, is_publicly_visible, created_at, menus(id)'
    )
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return ((data || []) as any[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    city: row.city ?? null,
    postal_code: row.postal_code ?? null,
    profile_picture: row.profile_picture ?? null,
    is_publicly_visible: row.is_publicly_visible !== false,
    created_at: row.created_at,
    menuCount: Array.isArray(row.menus) ? row.menus.length : 0,
  }))
}

export function fetchConversationsPage(
  includeHistory: boolean,
  q: string,
  offset = 0
): Promise<ConversationsPage> {
  const params = new URLSearchParams({
    limit: String(CONVERSATIONS_PAGE_SIZE),
    offset: String(offset),
    include_expired: includeHistory ? '1' : '0',
  })
  if (q.trim()) params.set('q', q.trim())
  return getJson<ConversationsPage>(`/api/admin/conversations?${params}`)
}

export async function fetchExhausted(): Promise<ExhaustedPayload> {
  const data = await getJson<ExhaustedPayload>('/api/admin/exhausted-bookings')
  const bookings = data.bookings || []
  const count =
    typeof data.count === 'number' && Number.isFinite(data.count)
      ? data.count
      : bookings.filter((b) => !b.alreadyReassigned).length
  return { bookings, count }
}

export function fetchAnalytics(period: string, start?: string, end?: string): Promise<OverviewData> {
  const params = new URLSearchParams({ period })
  if (period === 'custom' && start && end) {
    params.set('start', start)
    params.set('end', end)
  }
  return getJson<OverviewData>(`/api/admin/analytics?${params}`)
}

export const fetchOverview = () => fetchAnalytics('week')

export function fetchEmails(): Promise<EmailsPayload> {
  return getJson<EmailsPayload>('/api/admin/emails')
}
