import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * #28 — mise à jour convives / enfants : chef de la prestation uniquement.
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

    const { bookingRequestId, guestsCount, childrenCount } = await request.json()
    if (!bookingRequestId || guestsCount === undefined) {
      return NextResponse.json(
        { error: 'bookingRequestId et guestsCount requis' },
        { status: 400 }
      )
    }

    if (guestsCount < 1) {
      return NextResponse.json(
        { error: 'Le nombre de convives doit être au moins 1' },
        { status: 400 }
      )
    }

    const finalChildrenCount = childrenCount !== undefined ? parseInt(childrenCount, 10) : 0
    if (finalChildrenCount < 0) {
      return NextResponse.json(
        { error: "Le nombre d'enfants ne peut pas être négatif" },
        { status: 400 }
      )
    }
    if (finalChildrenCount > guestsCount) {
      return NextResponse.json(
        {
          error:
            "Le nombre d'enfants ne peut pas être supérieur au nombre total de convives",
        },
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

    const currentStatus = (bookingRequest as any).status
    if (
      currentStatus === 'validated_by_client' ||
      currentStatus === 'cancelled' ||
      currentStatus === 'completed'
    ) {
      return NextResponse.json(
        { error: 'La réservation ne peut plus être modifiée' },
        { status: 400 }
      )
    }

    const updateData: any = {
      guests_count: guestsCount,
      updated_at: new Date().toISOString(),
    }
    if (childrenCount !== undefined) {
      updateData.children_count = finalChildrenCount
    }

    // Si des menu_lines existent, répartir la quantité sur la 1ʳᵉ ligne (legacy simple).
    const existingLines = Array.isArray((bookingRequest as any).menu_lines)
      ? (bookingRequest as any).menu_lines
      : null
    if (existingLines && existingLines.length > 0) {
      const next = existingLines.map((line: any, index: number) =>
        index === 0
          ? { ...line, quantity: Math.max(1, guestsCount - (finalChildrenCount || 0) || guestsCount) }
          : line
      )
      // Keep sum aligned: set first line to guestsCount if single line.
      if (next.length === 1) {
        next[0].quantity = guestsCount
      }
      updateData.menu_lines = next
    }

    const { error: updateError } = await supabaseAdmin
      .from('booking_requests')
      // @ts-expect-error - Supabase type inference issue
      .update(updateData)
      .eq('id', bookingRequestId)

    if (updateError) {
      console.error('[booking-guests] Error updating guests count:', updateError)
      return NextResponse.json({ error: 'Erreur lors de la mise à jour' }, { status: 500 })
    }

    return NextResponse.json({ success: true, guestsCount, childrenCount: finalChildrenCount })
  } catch (error: any) {
    console.error('[booking-guests] Error:', error)
    return NextResponse.json({ error: 'Erreur interne' }, { status: 500 })
  }
}
