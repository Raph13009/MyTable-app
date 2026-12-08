import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'
const ANALYTICS_EVENT = 'email_flow_suggestion'

export const dynamic = 'force-dynamic'

export type EmailFlowSuggestion = {
  id: string
  body: string
  scenario: string | null
  email_ref: string | null
  status: 'open' | 'done' | 'dismissed'
  created_by: string | null
  created_at: string
  resolved_at: string | null
  admin_note: string | null
}

type StoreMode = 'table' | 'analytics'

async function requireAdmin() {
  const supabaseAuth = await createClient()
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser()
  if (!user || user.id !== ADMIN_UID) return null
  return user
}

function table(admin: ReturnType<typeof createAdminClient>, name: string) {
  // Table may be absent from generated Database types until types are regenerated.
  return (admin as any).from(name)
}

async function resolveStore(admin: ReturnType<typeof createAdminClient>): Promise<StoreMode> {
  const probe = await table(admin, 'email_flow_suggestions').select('id').limit(1)
  if (!probe.error) return 'table'
  // PGRST205 = table missing from schema cache
  return 'analytics'
}

function fromAnalyticsRow(row: {
  id: string
  user_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}): EmailFlowSuggestion {
  const meta = row.metadata || {}
  const status =
    meta.status === 'done' || meta.status === 'dismissed' || meta.status === 'open'
      ? meta.status
      : 'open'
  return {
    id: row.id,
    body: typeof meta.body === 'string' ? meta.body : '',
    scenario: typeof meta.scenario === 'string' ? meta.scenario : null,
    email_ref: typeof meta.email_ref === 'string' ? meta.email_ref : null,
    status,
    created_by: row.user_id,
    created_at: row.created_at,
    resolved_at: typeof meta.resolved_at === 'string' ? meta.resolved_at : null,
    admin_note: typeof meta.admin_note === 'string' ? meta.admin_note : null,
  }
}

export async function GET(request: Request) {
  try {
    const user = await requireAdmin()
    if (!user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const admin = createAdminClient()
    const store = await resolveStore(admin)

    if (store === 'table') {
      let query = table(admin, 'email_flow_suggestions')
        .select(
          'id, body, scenario, email_ref, status, created_by, created_at, resolved_at, admin_note'
        )
        .order('created_at', { ascending: false })
        .limit(100)

      if (status === 'open' || status === 'done' || status === 'dismissed') {
        query = query.eq('status', status)
      }

      const { data, error } = await query
      if (error) {
        console.error('[email-flow-suggestions GET]', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({
        suggestions: (data ?? []) as EmailFlowSuggestion[],
        store,
      })
    }

    const { data, error } = await table(admin, 'analytics_events')
      .select('id, user_id, metadata, created_at')
      .eq('event_type', ANALYTICS_EVENT)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      console.error('[email-flow-suggestions GET analytics]', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    let suggestions = (data ?? []).map((row: any) => fromAnalyticsRow(row))
    if (status === 'open' || status === 'done' || status === 'dismissed') {
      suggestions = suggestions.filter((s: EmailFlowSuggestion) => s.status === status)
    }

    return NextResponse.json({ suggestions, store })
  } catch (e) {
    console.error('[email-flow-suggestions GET]', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAdmin()
    if (!user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const payload = await request.json().catch(() => ({}))
    const body = typeof payload.body === 'string' ? payload.body.trim() : ''
    const scenario =
      typeof payload.scenario === 'string' && payload.scenario.trim()
        ? payload.scenario.trim().slice(0, 64)
        : null
    const emailRef =
      typeof payload.email_ref === 'string' && payload.email_ref.trim()
        ? payload.email_ref.trim().slice(0, 32)
        : null

    if (!body || body.length < 3) {
      return NextResponse.json(
        { error: 'Écrivez une suggestion (au moins quelques mots).' },
        { status: 400 }
      )
    }
    if (body.length > 4000) {
      return NextResponse.json({ error: 'Suggestion trop longue (max 4000 caractères).' }, { status: 400 })
    }

    const admin = createAdminClient()
    const store = await resolveStore(admin)

    if (store === 'table') {
      const { data, error } = await table(admin, 'email_flow_suggestions')
        .insert({
          body,
          scenario,
          email_ref: emailRef,
          created_by: user.id,
          status: 'open',
        })
        .select(
          'id, body, scenario, email_ref, status, created_by, created_at, resolved_at, admin_note'
        )
        .single()

      if (error) {
        console.error('[email-flow-suggestions POST]', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ suggestion: data as EmailFlowSuggestion, store }, { status: 201 })
    }

    const { data, error } = await table(admin, 'analytics_events')
      .insert({
        user_id: user.id,
        role: 'admin',
        event_type: ANALYTICS_EVENT,
        page: 'admin_email_sequences',
        metadata: {
          body,
          scenario,
          email_ref: emailRef,
          status: 'open',
          resolved_at: null,
          admin_note: null,
        },
      })
      .select('id, user_id, metadata, created_at')
      .single()

    if (error) {
      console.error('[email-flow-suggestions POST analytics]', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(
      {
        suggestion: fromAnalyticsRow(data),
        store,
      },
      { status: 201 }
    )
  } catch (e) {
    console.error('[email-flow-suggestions POST]', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAdmin()
    if (!user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const payload = await request.json().catch(() => ({}))
    const id = typeof payload.id === 'string' ? payload.id : ''
    const status = payload.status
    const adminNote =
      typeof payload.admin_note === 'string' ? payload.admin_note.trim().slice(0, 1000) : undefined

    if (!id) {
      return NextResponse.json({ error: 'id requis' }, { status: 400 })
    }
    if (status !== 'open' && status !== 'done' && status !== 'dismissed') {
      return NextResponse.json({ error: 'status invalide' }, { status: 400 })
    }

    const admin = createAdminClient()
    const store = await resolveStore(admin)

    if (store === 'table') {
      const patch: Record<string, unknown> = { status }
      patch.resolved_at = status === 'open' ? null : new Date().toISOString()
      if (adminNote !== undefined) patch.admin_note = adminNote || null

      const { data, error } = await table(admin, 'email_flow_suggestions')
        .update(patch)
        .eq('id', id)
        .select(
          'id, body, scenario, email_ref, status, created_by, created_at, resolved_at, admin_note'
        )
        .single()

      if (error) {
        console.error('[email-flow-suggestions PATCH]', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
      return NextResponse.json({ suggestion: data as EmailFlowSuggestion, store })
    }

    const existing = await table(admin, 'analytics_events')
      .select('id, user_id, metadata, created_at')
      .eq('id', id)
      .eq('event_type', ANALYTICS_EVENT)
      .maybeSingle()

    if (existing.error || !existing.data) {
      return NextResponse.json({ error: 'Suggestion introuvable' }, { status: 404 })
    }

    const prevMeta = (existing.data.metadata || {}) as Record<string, unknown>
    const nextMeta = {
      ...prevMeta,
      status,
      resolved_at: status === 'open' ? null : new Date().toISOString(),
      ...(adminNote !== undefined ? { admin_note: adminNote || null } : {}),
    }

    const { data, error } = await table(admin, 'analytics_events')
      .update({ metadata: nextMeta })
      .eq('id', id)
      .select('id, user_id, metadata, created_at')
      .single()

    if (error) {
      console.error('[email-flow-suggestions PATCH analytics]', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      suggestion: fromAnalyticsRow(data),
      store,
    })
  } catch (e) {
    console.error('[email-flow-suggestions PATCH]', e)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
