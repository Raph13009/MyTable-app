import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  isAlreadyReassignedNotes,
  isOpenForAdminReprise,
  isReassignCloneNotes,
} from '@/lib/adminReprise'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'
/** UI list size — total open count is returned separately and is not capped. */
const LIST_LIMIT = 100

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

    // Fetch all expired/refused candidates (id+notes for accurate count; full rows for the list).
    // No hard cap of 80 on the open-count — that previously froze the badge at 80.
    const { data, error } = await admin
      .from('booking_requests')
      .select(
        'id, status, first_name, last_name, email, phone, city, postal_code, guests_count, booking_date, service_type, budget, notes, created_at, updated_at, chef_id, fallback_group_id, chefs(name)'
      )
      .in('status', ['expired', 'refused'])
      .order('updated_at', { ascending: false })

    if (error) throw error

    const open = (data || [])
      .filter((row: any) => isOpenForAdminReprise(String(row.status || ''), row.notes))
      .map((row: any) => ({
        ...row,
        chefName: row.chefs?.name || null,
        alreadyReassigned: isAlreadyReassignedNotes(row.notes),
        isReassignClone: isReassignCloneNotes(row.notes),
      }))

    const count = open.length
    const bookings = open.slice(0, LIST_LIMIT)

    return NextResponse.json({ bookings, count })
  } catch (e: any) {
    console.error('[exhausted-bookings]', e)
    return NextResponse.json({ error: e.message || 'Erreur' }, { status: 500 })
  }
}
