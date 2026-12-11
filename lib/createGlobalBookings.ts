import type { SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/types/database'
import { generateDecisionToken, hashToken, getBaseUrl, sanitizeBookingNotes } from '@/lib/utils'
import { insertBookingNotesAsFirstMessage } from '@/lib/bookingConversation'
import { ensureConversationParticipants } from '@/lib/ensureParticipants'
import { sendEmail, emailTemplates, emailSubjects } from '@/lib/email'
import { getServiceTypeLabel } from '@/lib/i18n/constants'
import { formatDateForDisplay } from '@/lib/dateUtils'
import { notifyChefFallbackBookingWhatsApp } from '@/lib/whatsapp'
import { getBackupResponseTimeoutAt } from '@/lib/fallbackBookings'
import {
  estimateBookingAmount,
  stripGlobalMarker,
  withGlobalMarker,
  withLocaleMarker,
  type GlobalServiceType,
} from '@/lib/globalBooking'

type AdminClient = SupabaseClient<Database>

export type GlobalBookingPayload = {
  firstName: string
  lastName: string
  email: string
  phone: string
  serviceType: GlobalServiceType
  city: string
  postalCode: string
  fullAddress?: string | null
  eventLatitude?: number | null
  eventLongitude?: number | null
  guestsCount: number
  childrenCount?: number
  bookingDate?: string | null
  isDateFlexible?: boolean
  alternativeDates?: string[]
  mealTime?: 'dejeuner' | 'diner' | null
  budget: number
  courseTopic?: string | null
  selectedDates?: string[] | null
  mealOptions?: unknown
  notes?: string | null
  locale?: string
}

export type MatchedChef = {
  id: string
  name: string
  email: string | null
  phone?: string | null
}

/**
 * Crée jusqu'à N demandes pending (même groupe), emails + WhatsApp chefs.
 * Premier acceptant verrouille le groupe (#37).
 */
export async function createGlobalBookingsForChefs(
  supabase: AdminClient,
  payload: GlobalBookingPayload,
  chefs: MatchedChef[]
): Promise<{ groupId: string | null; bookingIds: string[] }> {
  if (chefs.length === 0) {
    return { groupId: null, bookingIds: [] }
  }

  const now = new Date()
  const notes = withGlobalMarker(withLocaleMarker(payload.notes, payload.locale))
  const baseUrl = getBaseUrl()
  const bookingIds: string[] = []
  let groupId: string | null = null

  for (const chef of chefs) {
    const { data: conversation, error: conversationError } = await (supabase
      .from('conversations') as any)
      .insert({} as any)
      .select('id')
      .single()

    if (conversationError || !conversation?.id) {
      console.error('[global] conversation error', conversationError?.message)
      continue
    }

    const insertPayload: Record<string, unknown> = {
      chef_id: chef.id,
      conversation_id: conversation.id,
      first_name: payload.firstName,
      last_name: payload.lastName,
      email: payload.email,
      phone: payload.phone,
      booking_date: payload.bookingDate || payload.selectedDates?.[0] || null,
      is_date_flexible: payload.isDateFlexible || false,
      alternative_dates: payload.alternativeDates || [],
      city: payload.city,
      postal_code: payload.postalCode,
      full_address: payload.fullAddress || null,
      event_latitude: payload.eventLatitude ?? null,
      event_longitude: payload.eventLongitude ?? null,
      guests_count: payload.guestsCount,
      children_count: payload.childrenCount || 0,
      has_allergies: false,
      allergies_details: null,
      menu_id: null,
      notes,
      service_type: payload.serviceType,
      period_days: null,
      meal_time: payload.mealTime || null,
      budget: payload.budget,
      course_topic: payload.courseTopic || null,
      selected_dates: payload.selectedDates || null,
      meal_options: payload.mealOptions || null,
      total_price: payload.serviceType === 'mise_en_demeure' ? payload.budget : null,
      is_price_custom: false,
      menu_content: null,
      status: 'pending',
      request_sent_at: now.toISOString(),
      fallback_enabled: true,
      fallback_next_chef_ids: [],
      fallback_timeout_at: getBackupResponseTimeoutAt(now.getTime()),
      // Sibling broadcast — not a primary exclusive window
      fallback_previous_booking_id: groupId,
      fallback_group_id: groupId,
    }

    const { data: newBooking, error: bookingError } = await (supabase
      .from('booking_requests') as any)
      .insert(insertPayload as any)
      .select('*')
      .single()

    if (bookingError || !newBooking?.id) {
      console.error('[global] booking insert error', bookingError?.message)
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

    const clientEmail = payload.email.toLowerCase().trim()
    const chefEmail = (chef.email || '').toLowerCase().trim()

    await ensureConversationParticipants(supabase, [
      { conversation_id: conversation.id, email: clientEmail, role: 'client', user_id: null },
      { conversation_id: conversation.id, email: chefEmail, role: 'chef', user_id: null },
    ])

    await insertBookingNotesAsFirstMessage(
      supabase,
      conversation.id,
      clientEmail,
      sanitizeBookingNotes(stripGlobalMarker(notes) || null)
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
      serviceType: payload.serviceType,
      budget: payload.budget,
      guestsCount: payload.guestsCount,
      totalPrice: payload.serviceType === 'mise_en_demeure' ? payload.budget : null,
      daysCount: payload.selectedDates?.length || 0,
    })

    const bookingDetails: any = {
      firstName: payload.firstName,
      lastName: payload.lastName,
      phone: payload.phone,
      serviceType: payload.serviceType,
      serviceTypeLabel: getServiceTypeLabel(payload.serviceType, 'fr'),
      city: payload.city,
      postalCode: payload.postalCode,
      guestsCount: payload.guestsCount,
      childrenCount: payload.childrenCount || 0,
      notes: stripForChef(notes),
      budgetPerPerson: payload.serviceType === 'mise_en_demeure' ? null : estimate.unitPrice,
      pricePerDay: payload.serviceType === 'mise_en_demeure' ? estimate.unitPrice : null,
      estimatedTotalPrice: estimate.estimatedTotal,
      bookingDate: payload.bookingDate
        ? formatDateForDisplay(payload.bookingDate, 'fr-FR')
        : null,
      mealTimeLabel:
        payload.mealTime === 'dejeuner'
          ? 'Déjeuner'
          : payload.mealTime === 'diner'
            ? 'Dîner'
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
            baseUrl
          ),
        })
      } catch (e) {
        console.error('[global] chef email failed', e)
      }
    }

    try {
      await notifyChefFallbackBookingWhatsApp({
        supabase: supabase as any,
        chefPhone: chef.phone,
        chefName: chef.name,
        bookingDetails: {
          firstName: payload.firstName,
          lastName: payload.lastName,
          city: payload.city,
          postalCode: payload.postalCode,
          guestsCount: payload.guestsCount,
          childrenCount: payload.childrenCount || 0,
          bookingDate: payload.bookingDate
            ? formatDateForDisplay(payload.bookingDate, 'fr-FR')
            : null,
          selectedDates: payload.selectedDates || null,
          serviceType: payload.serviceType,
          serviceTypeLabel: getServiceTypeLabel(payload.serviceType, 'fr'),
        },
        bookingRequestId: newBooking.id,
        logContext: 'global-booking',
      })
    } catch (e) {
      console.error('[global] whatsapp failed', e)
    }

    bookingIds.push(newBooking.id)
  }

  return { groupId, bookingIds }
}

function stripForChef(notes: string): string {
  return stripGlobalMarker(notes)
}
