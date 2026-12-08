import type { SupabaseClient } from '@supabase/supabase-js'
import { sendBookingRelayTakeoverEmail } from '@/lib/sendBookingRelayTakeoverEmail'

type AdminClient = SupabaseClient

/**
 * Email client après refus sans chef fallback contacté.
 * Mutualisé avec l’expiration (#34) : trame unique « Nous prenons le relais ».
 */
export async function sendBookingRefusedClientEmail(
  supabase: AdminClient,
  booking: {
    id: string
    chef_id: string
    first_name?: string | null
    last_name?: string | null
    email: string
    fallback_enabled?: boolean
    event_latitude?: number | null
    event_longitude?: number | null
    full_address?: string | null
    city?: string | null
    postal_code?: string | null
    booking_date?: string | null
    notes?: string | null
  },
  _chefFirstName: string,
  baseUrl: string
): Promise<void> {
  await sendBookingRelayTakeoverEmail(supabase, booking, baseUrl)
}
