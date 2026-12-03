import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'

export const dynamic = 'force-dynamic'

/** Demandes expirées / refusées éligibles à une reprise admin (#21). */
export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user || user.id !== ADMIN_UID) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('booking_requests')
      .select(
        'id, status, first_name, last_name, email, phone, city, postal_code, guests_count, booking_date, service_type, budget, notes, created_at, updated_at, chef_id, fallback_group_id, chefs(name)'
      )
      .in('status', ['expired', 'refused'])
      .order('updated_at', { ascending: false })
      .limit(80)

    if (error) throw error

    const bookings = (data || []).map((row: any) => ({
      ...row,
      chefName: row.chefs?.name || null,
      alreadyReassigned: typeof row.notes === 'string' && row.notes.includes('[[mt:reassigned:'),
      isReassignClone:
        typeof row.notes === 'string' && row.notes.includes('[[mt:reassign]]'),
    }))

    // Masquer les clones de reprise dans la file « sources »
    const sources = bookings.filter((b) => !b.isReassignClone)

    return NextResponse.json({ bookings: sources })
  } catch (e: any) {
    console.error('[exhausted-bookings]', e)
    return NextResponse.json({ error: e.message || 'Erreur' }, { status: 500 })
  }
}
