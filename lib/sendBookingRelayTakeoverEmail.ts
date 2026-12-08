import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email'
import {
  buildBookingRelayTakeoverToClientHtml,
  getBookingRelayTakeoverSubject,
} from '@/lib/bookingRelayTakeoverEmail'
import { getLocaleFromBookingNotes } from '@/lib/globalBooking'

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
  await sendEmail({
    to: OPS_ALERT_EMAIL,
    subject: `[MyTable] Relais à prendre — demande ${booking.id.slice(0, 8)}`,
    html: `
      <p>Fin de chaîne chefs (refus ou délai) — aucun acceptant.</p>
      <ul>
        <li><strong>Booking:</strong> ${booking.id}</li>
        <li><strong>Client:</strong> ${clientLabel} &lt;${booking.email}&gt;</li>
        <li><strong>Ville:</strong> ${booking.city || '—'}</li>
        <li><strong>Date:</strong> ${booking.booking_date || '—'}</li>
      </ul>
      <p>Action: sélectionner jusqu'à 2 profils adaptés (trame p.28).</p>
    `,
  })
}
