import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'
import {
  buildBookingRelayTakeoverToClientHtml,
  buildRelayTakeoverOpsHtml,
  formatBudgetLabel,
  formatGuestsLabel,
  getBookingRelayTakeoverSubject,
  mealMomentLabel,
} from '@/lib/bookingRelayTakeoverEmail'
import { buildBookingDetailsForChefEmail } from '@/lib/fallbackBookings'
import { estimateBookingAmount, getLocaleFromBookingNotes } from '@/lib/globalBooking'

type AdminClient = SupabaseClient

const OPS_ALERT_EMAIL =
  process.env.MYTABLE_OPS_ALERT_EMAIL?.trim() || 'contact@guidemytable.fr'

/**
 * #34 — après épuisement de la chaîne (refus chef ou expiration 3h) :
 * mail client « Nous prenons le relais » + alerte ops.
 * Remplace le parcours « autres chefs à proximité » sur cette voie.
 */
export async function sendBookingRelayTakeoverEmail(
  _supabase: AdminClient,
  booking: {
    id: string
    first_name?: string | null
    last_name?: string | null
    email: string
    city?: string | null
    booking_date?: string | null
    notes?: string | null
    meal_time?: string | null
    guests_count?: number | null
    children_count?: number | null
    service_type?: string | null
    budget?: number | null
    total_price?: number | null
    menu_id?: string | null
    is_price_custom?: boolean | null
    selected_dates?: unknown
  },
  baseUrl: string
): Promise<void> {
  const clientFirstName = booking.first_name || ''
  const locale = getLocaleFromBookingNotes(booking.notes)

  await sendEmail({
    to: booking.email,
    subject: getBookingRelayTakeoverSubject(locale),
    html: buildBookingRelayTakeoverToClientHtml(clientFirstName, baseUrl, locale),
  })

  const clientLabel =
    [booking.first_name, booking.last_name].filter(Boolean).join(' ') || booking.email

  let mealLabel = mealMomentLabel(booking.meal_time)
  let guestsLabel = formatGuestsLabel(booking.guests_count, booking.children_count)
  let budgetLabel = '—'
  try {
    const details = await buildBookingDetailsForChefEmail(_supabase, booking)
    if (details.mealTimeLabel) mealLabel = details.mealTimeLabel
    if (details.guestsCount) guestsLabel = formatGuestsLabel(details.guestsCount, details.childrenCount)
    let total = details.estimatedTotalPrice
    if (
      !total &&
      !booking.is_price_custom &&
      (booking.service_type === 'repas_domicile' || booking.service_type === 'cours_cuisine')
    ) {
      total = estimateBookingAmount({
        serviceType: booking.service_type,
        budget: booking.total_price,
        guestsCount: booking.guests_count,
      }).estimatedTotal
    }
    budgetLabel = formatBudgetLabel(total)
  } catch (error) {
    console.error('[relay] ops amount', error)
  }

  await sendEmail({
    to: OPS_ALERT_EMAIL,
    subject: `[MyTable] Relais à prendre — demande ${booking.id.slice(0, 8)}`,
    html: buildRelayTakeoverOpsHtml({
      bookingId: booking.id,
      clientLabel,
      clientEmail: booking.email,
      city: booking.city,
      bookingDate: booking.booking_date,
      mealTimeLabel: mealLabel,
      guestsLabel,
      totalBudgetLabel: budgetLabel,
    }),
  })
}
