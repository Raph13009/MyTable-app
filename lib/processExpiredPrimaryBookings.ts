import type { SupabaseClient } from '@supabase/supabase-js'
import {
  dispatchFallbackToAllBackupChefs,
  fetchExpiredBackupResponseWindowBookings,
  fetchExpiredPrimaryExclusiveWindowBookings,
  shouldNotifyClientOfFallbackExhaustion,
  type FallbackDispatchResult,
} from '@/lib/fallbackBookings'
import { sendBookingRelayTakeoverEmail } from '@/lib/sendBookingRelayTakeoverEmail'
import { getBaseUrl } from '@/lib/utils'

type AdminClient = SupabaseClient

export type ProcessExpiredPrimaryWindowsResult = {
  processed: number
  expired: number
  forwarded: number
  notified: number
  backupsExpired: number
}

type ProcessExpiredWindowsOptions = {
  now?: Date
  baseUrl?: string
  fetchExpired?: typeof fetchExpiredPrimaryExclusiveWindowBookings
  fetchExpiredBackups?: typeof fetchExpiredBackupResponseWindowBookings
  dispatchFallback?: typeof dispatchFallbackToAllBackupChefs
  shouldNotifyClient?: typeof shouldNotifyClientOfFallbackExhaustion
  notifyClient?: typeof sendBookingRelayTakeoverEmail
}

async function expirePendingBooking(supabase: AdminClient, bookingId: string): Promise<boolean> {
  const { data: lockedRow } = await (supabase.from('booking_requests') as any)
    .update({ status: 'expired' })
    .eq('id', bookingId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle()

  if (!lockedRow?.id) return false

  await (supabase.from('decision_tokens') as any)
    .update({ used: true })
    .eq('booking_request_id', bookingId)
    .eq('used', false)

  return true
}

/**
 * Expire primary bookings whose 3h exclusive window has elapsed.
 * If the client selected replacement chefs, broadcast to them.
 * Otherwise (or if none could be contacted), send the relay-takeover email (#34).
 * Also expires backup bookings past their 3h window and notifies when the group is exhausted.
 */
export async function processExpiredPrimaryExclusiveWindows(
  supabase: AdminClient,
  options?: ProcessExpiredWindowsOptions
): Promise<ProcessExpiredPrimaryWindowsResult> {
  const now = options?.now ?? new Date()
  const baseUrl = options?.baseUrl ?? getBaseUrl()
  const fetchExpired = options?.fetchExpired ?? fetchExpiredPrimaryExclusiveWindowBookings
  const fetchExpiredBackups =
    options?.fetchExpiredBackups ?? fetchExpiredBackupResponseWindowBookings
  const dispatchFallback = options?.dispatchFallback ?? dispatchFallbackToAllBackupChefs
  const shouldNotifyClient = options?.shouldNotifyClient ?? shouldNotifyClientOfFallbackExhaustion
  const notifyClient = options?.notifyClient ?? sendBookingRelayTakeoverEmail

  const timedOutBookings = await fetchExpired(supabase as any, now)

  const result: ProcessExpiredPrimaryWindowsResult = {
    processed: timedOutBookings.length,
    expired: 0,
    forwarded: 0,
    notified: 0,
    backupsExpired: 0,
  }

  for (const booking of timedOutBookings) {
    const locked = await expirePendingBooking(supabase, booking.id)
    if (!locked) continue

    result.expired += 1

    const fallbackResults: FallbackDispatchResult[] = await dispatchFallback(
      supabase as any,
      booking,
      'timeout'
    )

    if (fallbackResults.length > 0) {
      result.forwarded += fallbackResults.length
      continue
    }

    const shouldNotify = await shouldNotifyClient(supabase as any, booking)
    if (!shouldNotify) continue

    try {
      await notifyClient(supabase as any, booking, baseUrl)
      result.notified += 1
    } catch (emailError) {
      console.error('[check-fallback-bookings] Error sending relay email:', emailError)
    }
  }

  const timedOutBackups = await fetchExpiredBackups(supabase as any, now)
  result.processed += timedOutBackups.length

  for (const booking of timedOutBackups) {
    const locked = await expirePendingBooking(supabase, booking.id)
    if (!locked) continue

    result.backupsExpired += 1
    result.expired += 1

    const shouldNotify = await shouldNotifyClient(supabase as any, booking)
    if (!shouldNotify) continue

    try {
      await notifyClient(supabase as any, booking, baseUrl)
      result.notified += 1
    } catch (emailError) {
      console.error('[check-fallback-bookings] Error sending relay email (backup):', emailError)
    }
  }

  return result
}
