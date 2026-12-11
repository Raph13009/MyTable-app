import type { SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/types/database'
import { generateDecisionToken, hashToken, getBaseUrl, sanitizeBookingNotes } from '@/lib/utils'
import { insertBookingNotesAsFirstMessage } from '@/lib/bookingConversation'
import { ensureConversationParticipants } from '@/lib/ensureParticipants'
import { sendEmail, emailTemplates, emailSubjects } from '@/lib/email'
import { getServiceTypeLabel } from '@/lib/i18n/constants'
import { formatDateForDisplay } from '@/lib/dateUtils'
import { getBackupResponseTimeoutAt } from '@/lib/fallbackBookings'
import {
  MANUAL_REASSIGN_MARKER,
  withManualReassignMarker,
  stripManualReassignMarker,
} from '@/lib/manualReassign'
import { estimateBookingAmount, stripGlobalMarker } from '@/lib/globalBooking'

type AdminClient = SupabaseClient<Database>

type ChefRow = { id: string; name: string; email: string | null }

/**
 * #21 — clone une demande épuisée vers 1–2 chefs (parallèle, jusqu’à 2 accepts).
 */
export async function createReassignBookingsForChefs(
  supabase: AdminClient,
  sourceBooking: any,
  chefs: ChefRow[]
): Promise<{ groupId: string | null; bookingIds: string[] }> {
  if (chefs.length === 0) return { groupId: null, bookingIds: [] }

  const now = new Date()
  // Preserve client locale marker from the source request when present.
  const notes = withManualReassignMarker(
    `Reprise admin depuis ${sourceBooking.id}\n${sourceBooking.notes || ''}`
  )
  const baseUrl = getBaseUrl()
  const bookingIds: string[] = []
  let groupId: string | null = null

  for (const chef of chefs) {
    const { data: conversation, error: conversationError } = await (supabase
      .from('conversations') as any)
      .insert({} as any)
      .select('id')
      .single()

    if (conversationError || !conversation?.id) continue

    const insertPayload: Record<string, unknown> = {
      chef_id: chef.id,
      conversation_id: conversation.id,
      first_name: sourceBooking.first_name,
      last_name: sourceBooking.last_name,
      email: sourceBooking.email,
      phone: sourceBooking.phone,
      booking_date: sourceBooking.booking_date,
      is_date_flexible: sourceBooking.is_date_flexible || false,
      alternative_dates: sourceBooking.alternative_dates || [],
      city: sourceBooking.city,
      postal_code: sourceBooking.postal_code,
      full_address: sourceBooking.full_address || null,
      event_latitude: sourceBooking.event_latitude ?? null,
      event_longitude: sourceBooking.event_longitude ?? null,
      guests_count: sourceBooking.guests_count,
      children_count: sourceBooking.children_count || 0,
      has_allergies: sourceBooking.has_allergies || false,
      allergies_details: sourceBooking.allergies_details,
      menu_id: null,
      notes,
      service_type: sourceBooking.service_type,
      period_days: sourceBooking.period_days,
      meal_time: sourceBooking.meal_time,
      budget: sourceBooking.budget,
      course_topic: sourceBooking.course_topic,
      selected_dates: sourceBooking.selected_dates,
      meal_options: sourceBooking.meal_options,
      total_price: sourceBooking.total_price,
      is_price_custom: false,
      menu_content: null,
      status: 'pending',
      request_sent_at: now.toISOString(),
      fallback_enabled: true,
      fallback_next_chef_ids: [],
      fallback_timeout_at: getBackupResponseTimeoutAt(now.getTime()),
      fallback_previous_booking_id: groupId,
      fallback_group_id: groupId,
      fallback_previous_booking_id_source: sourceBooking.id,
    }

    // Remove unknown column if schema has no such field
    delete insertPayload.fallback_previous_booking_id_source

    const { data: newBooking, error: bookingError } = await (supabase
      .from('booking_requests') as any)
      .insert(insertPayload as any)
      .select('*')
      .single()

    if (bookingError || !newBooking?.id) {
      console.error('[reassign] insert', bookingError?.message)
      continue
    }

    if (!groupId) {
      groupId = newBooking.id
      await (supabase.from('booking_requests') as any)
        .update({
          fallback_group_id: groupId,
          fallback_previous_booking_id: groupId,
        })
        .eq('id', groupId)
    }

    await (supabase.from('conversations') as any)
      .update({ booking_request_id: newBooking.id })
      .eq('id', conversation.id)

    const clientEmail = (sourceBooking.email || '').toLowerCase().trim()
    const chefEmail = (chef.email || '').toLowerCase().trim()

    await ensureConversationParticipants(supabase, [
      { conversation_id: conversation.id, email: clientEmail, role: 'client', user_id: null },
      { conversation_id: conversation.id, email: chefEmail, role: 'chef', user_id: null },
    ])

    await insertBookingNotesAsFirstMessage(
      supabase,
      conversation.id,
      clientEmail,
      sanitizeBookingNotes(stripManualReassignMarker(notes) || notes)
    )

    const acceptToken = generateDecisionToken()
    const refuseToken = generateDecisionToken()
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    await (supabase.from('decision_tokens') as any).insert([
      {
        booking_request_id: newBooking.id,
        token_hash: await hashToken(acceptToken),
        action: 'accept',
        expires_at: expiresAt.toISOString(),
      },
      {
        booking_request_id: newBooking.id,
        token_hash: await hashToken(refuseToken),
        action: 'refuse',
        expires_at: expiresAt.toISOString(),
      },
    ])

    const acceptUrl = `${baseUrl}/decision?token=${acceptToken}&action=accept`
    const refuseUrl = `${baseUrl}/decision?token=${refuseToken}&action=refuse`
    const chefFirst = (chef.name || 'Chef').split(' ')[0]

    const estimate = estimateBookingAmount({
      serviceType: sourceBooking.service_type,
      budget: sourceBooking.budget,
      guestsCount: sourceBooking.guests_count,
      totalPrice: sourceBooking.total_price,
      daysCount: Array.isArray(sourceBooking.selected_dates)
        ? sourceBooking.selected_dates.length
        : 0,
      isPriceCustom: sourceBooking.is_price_custom,
    })
    const isHomeChef = sourceBooking.service_type === 'mise_en_demeure'

    const bookingDetails: any = {
      firstName: sourceBooking.first_name,
      lastName: sourceBooking.last_name,
      phone: sourceBooking.phone,
      serviceType: sourceBooking.service_type,
      serviceTypeLabel: getServiceTypeLabel(sourceBooking.service_type, 'fr'),
      city: sourceBooking.city,
      postalCode: sourceBooking.postal_code,
      guestsCount: sourceBooking.guests_count,
      childrenCount: sourceBooking.children_count || 0,
      notes: stripGlobalMarker(stripManualReassignMarker(notes)),
      budgetPerPerson: isHomeChef ? null : estimate.unitPrice,
      pricePerDay: isHomeChef ? estimate.unitPrice : null,
      estimatedTotalPrice: estimate.estimatedTotal,
      bookingDate: sourceBooking.booking_date
        ? formatDateForDisplay(sourceBooking.booking_date, 'fr-FR')
        : null,
      hideSelectedMenu: true,
    }

    if (chefEmail) {
      try {
        await sendEmail({
          to: chefEmail,
          subject: emailSubjects.bookingReplacementRequestToChef,
          html: emailTemplates.bookingReplacementRequestToChef(
            chefFirst,
            bookingDetails,
            acceptUrl,
            refuseUrl,
            baseUrl,
            {
              omitCountdown: true,
              // 2 chefs → mêmes règles que le backup broadcast (2 candidats).
              omitRaceParagraphs: chefs.length < 2,
            }
          ),
        })
      } catch (e) {
        console.error('[reassign] chef email', e)
      }
    }

    bookingIds.push(newBooking.id)
  }

  // Tag source so admin UI can show "déjà reprise"
  try {
    const tagged = `${sourceBooking.notes || ''}\n[[mt:reassigned:${groupId}]]`.trim()
    await (supabase.from('booking_requests') as any)
      .update({ notes: tagged, updated_at: now.toISOString() })
      .eq('id', sourceBooking.id)
  } catch (e) {
    console.error('[reassign] tag source', e)
  }

  return { groupId, bookingIds }
}
