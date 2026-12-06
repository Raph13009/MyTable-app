import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isAlreadyReassignedNotes } from '@/lib/adminReprise'
import { createReassignBookingsForChefs } from '@/lib/createReassignBookings'
import { MANUAL_REASSIGN_MAX_CHEFS } from '@/lib/manualReassign'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user || user.id !== ADMIN_UID) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const body = await request.json()
    const bookingId = String(body.bookingId || '').trim()
    const chefIds: string[] = Array.isArray(body.chefIds)
      ? [...new Set<string>(body.chefIds.filter((id: unknown): id is string => typeof id === 'string'))]
      : []

    if (!bookingId) {
      return NextResponse.json({ error: 'bookingId requis' }, { status: 400 })
    }
    if (chefIds.length < 1 || chefIds.length > MANUAL_REASSIGN_MAX_CHEFS) {
      return NextResponse.json(
        { error: `Choisir 1 ou ${MANUAL_REASSIGN_MAX_CHEFS} chefs distincts` },
        { status: 400 }
      )
    }

    const admin = createAdminClient()
    const { data: source, error: sourceError } = await admin
      .from('booking_requests')
      .select('*')
      .eq('id', bookingId)
      .single()

    if (sourceError || !source) {
      return NextResponse.json({ error: 'Demande introuvable' }, { status: 404 })
    }

    const status = (source as any).status
    if (status !== 'expired' && status !== 'refused') {
      return NextResponse.json(
        { error: 'Seules les demandes expirées ou refusées peuvent être reprises' },
        { status: 400 }
      )
    }

    if (isAlreadyReassignedNotes((source as any).notes)) {
      return NextResponse.json(
        { error: 'Cette demande a déjà été reprise' },
        { status: 400 }
      )
    }

    const { data: chefs, error: chefsError } = await admin
      .from('chefs')
      .select('id, name, email')
      .in('id', chefIds)

    if (chefsError || !chefs || chefs.length !== chefIds.length) {
      return NextResponse.json({ error: 'Chef(s) introuvable(s)' }, { status: 400 })
    }

    // Preserve selection order
    const ordered = chefIds
      .map((id) => chefs.find((c: any) => c.id === id))
      .filter(Boolean) as unknown as Array<{ id: string; name: string; email: string | null }>

    const result = await createReassignBookingsForChefs(admin as any, source, ordered)

    return NextResponse.json({
      success: true,
      groupId: result.groupId,
      bookingIds: result.bookingIds,
      matched: result.bookingIds.length,
    })
  } catch (e: any) {
    console.error('[reassign-booking]', e)
    return NextResponse.json({ error: e.message || 'Erreur' }, { status: 500 })
  }
}
