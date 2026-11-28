import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  normalizeMenuLines,
  sumMenuLineQuantities,
} from '@/lib/bookingMenuLines'

/**
 * Chef-only: save menu_lines + sync guests_count to sum(quantities).
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const supabaseAdmin = createAdminClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    const { bookingRequestId, menuLines } = await request.json()
    if (!bookingRequestId) {
      return NextResponse.json({ error: 'bookingRequestId requis' }, { status: 400 })
    }

    const normalized = normalizeMenuLines(menuLines)
    if (!Array.isArray(menuLines)) {
      return NextResponse.json({ error: 'menuLines doit être un tableau' }, { status: 400 })
    }
    if (menuLines.length > 0 && normalized.length !== menuLines.length) {
      return NextResponse.json(
        { error: 'Lignes menu invalides (nom, prix ≥ 0, quantité entière ≥ 1)' },
        { status: 400 }
      )
    }

    const { data: bookingRequest, error: bookingError } = await supabaseAdmin
      .from('booking_requests')
      .select('*, chefs(email)')
      .eq('id', bookingRequestId)
      .single()

    if (bookingError || !bookingRequest) {
      return NextResponse.json({ error: 'Réservation introuvable' }, { status: 404 })
    }

    const chefEmail = (bookingRequest as any).chefs?.email?.toLowerCase().trim()
    const userEmail = user.email?.toLowerCase().trim()
    if (!chefEmail || chefEmail !== userEmail) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const status = (bookingRequest as any).status
    if (status === 'validated_by_client' || status === 'cancelled' || status === 'completed') {
      return NextResponse.json({ error: 'La réservation ne peut plus être modifiée' }, { status: 400 })
    }

    const guestsCount = Math.max(1, sumMenuLineQuantities(normalized) || 1)
    const primaryMenuId = normalized[0]?.menu_id || (bookingRequest as any).menu_id || null

    const { error: updateError } = await supabaseAdmin
      .from('booking_requests')
      // @ts-expect-error - menu_lines not yet in generated types
      .update({
        menu_lines: normalized.length > 0 ? normalized : null,
        guests_count: guestsCount,
        menu_id: primaryMenuId,
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', bookingRequestId)

    if (updateError) {
      console.error('[booking-menu-lines] update error:', updateError)
      return NextResponse.json({ error: 'Erreur lors de la sauvegarde' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      menuLines: normalized,
      guestsCount,
    })
  } catch (error: any) {
    console.error('[booking-menu-lines] Error:', error)
    return NextResponse.json({ error: 'Erreur interne' }, { status: 500 })
  }
}
