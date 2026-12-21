import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { stripChefFacingNotes } from '@/lib/manualReassign'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'
const DEFAULT_LIMIT = 40
const MAX_LIMIT = 100
/** Statuts masqués par défaut dans la liste admin (#41). */
const HIDDEN_BY_DEFAULT = new Set(['expired', 'cancelled', 'completed', 'refused'])

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user || user.id !== ADMIN_UID) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const { searchParams } = request.nextUrl
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, parseInt(searchParams.get('limit') || String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT)
    )
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0)
    const includeExpired = searchParams.get('include_expired') === '1'
    const q = (searchParams.get('q') || '').trim().toLowerCase()

    const supabaseAdmin = createAdminClient()

    // Fenêtre plus large pour filtrer côté serveur après jointure booking.
    const fetchWindow = Math.min(MAX_LIMIT * 3, Math.max(limit + offset, limit) * 4)

    const { data: conversationsData, error: conversationsError } = await supabaseAdmin
      .from('conversations')
      .select('id, booking_request_id, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .range(0, fetchWindow - 1)

    if (conversationsError) throw conversationsError

    const convs = (conversationsData || []) as Array<{
      id: string
      booking_request_id: string | null
      created_at: string
      updated_at: string
    }>

    const bookingIds = [
      ...new Set(convs.map((c) => c.booking_request_id).filter((id): id is string => Boolean(id))),
    ]
    const convIds = convs.map((c) => c.id)

    // Réservations et derniers messages en parallèle (indépendants l'un de l'autre).
    const [bookingsResult, messagesResult] = await Promise.all([
      bookingIds.length > 0
        ? supabaseAdmin
            .from('booking_requests')
            .select(
              'id, status, created_at, first_name, last_name, email, booking_date, city, guests_count, chef_id'
            )
            .in('id', bookingIds)
        : Promise.resolve({ data: [], error: null }),
      convIds.length > 0
        ? supabaseAdmin
            .from('messages')
            .select('conversation_id, content, created_at, sender_email')
            .in('conversation_id', convIds)
            .order('created_at', { ascending: false })
            .limit(Math.min(convIds.length * 3, 500))
        : Promise.resolve({ data: [], error: null }),
    ])

    if (bookingsResult.error) throw bookingsResult.error
    if (messagesResult.error) throw messagesResult.error

    const bookingsById = new Map<string, any>()
    for (const row of bookingsResult.data || []) {
      bookingsById.set((row as any).id, row)
    }

    const lastMessageByConv = new Map<string, any>()
    for (const msg of messagesResult.data || []) {
      const m = msg as any
      if (!lastMessageByConv.has(m.conversation_id)) {
        lastMessageByConv.set(m.conversation_id, m)
      }
    }

    const chefIds = [
      ...new Set(
        [...bookingsById.values()]
          .map((b) => b.chef_id)
          .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
      ),
    ]

    const chefsById = new Map<string, { name: string; profile_picture: string | null }>()
    if (chefIds.length > 0) {
      const { data: chefs, error: chefsError } = await supabaseAdmin
        .from('chefs')
        .select('id, name, profile_picture')
        .in('id', chefIds)

      if (chefsError) throw chefsError
      for (const row of chefs || []) {
        const c = row as any
        chefsById.set(c.id, { name: c.name, profile_picture: c.profile_picture })
      }
    }

    let enriched = convs.map((conv) => {
      const booking = conv.booking_request_id
        ? bookingsById.get(conv.booking_request_id)
        : null
      const chef = booking?.chef_id ? chefsById.get(booking.chef_id) : null
      const bookingRequest = booking
        ? {
            ...booking,
            chefName: chef?.name ?? null,
            chefProfilePicture: chef?.profile_picture ?? null,
          }
        : null

      return {
        ...conv,
        bookingRequest,
        lastMessage: (() => {
          const last = lastMessageByConv.get(conv.id) || null
          if (!last) return null
          return { ...last, content: stripChefFacingNotes(last.content) }
        })(),
      }
    })

    if (!includeExpired) {
      enriched = enriched.filter((conv) => {
        const status = conv.bookingRequest?.status
        if (!status) return true
        return !HIDDEN_BY_DEFAULT.has(status)
      })
    }

    if (q) {
      enriched = enriched.filter((conv) => {
        const b = conv.bookingRequest
        if (!b) return false
        const hay = [b.first_name, b.last_name, b.email, b.chefName, b.city]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
    }

    const total = enriched.length
    const page = enriched.slice(offset, offset + limit)

    return NextResponse.json({
      conversations: page,
      pagination: {
        limit,
        offset,
        total,
        hasMore: offset + limit < total,
      },
    })
  } catch (error: any) {
    console.error('[admin/conversations] Error:', error)
    return NextResponse.json(
      {
        error: 'Erreur lors de la récupération des conversations',
        details: error.message,
      },
      { status: 500 }
    )
  }
}
