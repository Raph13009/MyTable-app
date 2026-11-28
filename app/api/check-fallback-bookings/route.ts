import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  FALLBACK_BACKUP_RESPONSE_WINDOW_HOURS,
  FALLBACK_EXCLUSIVE_WINDOW_HOURS,
} from '@/lib/fallbackBookings'
import { processExpiredPrimaryExclusiveWindows } from '@/lib/processExpiredPrimaryBookings'

export const dynamic = 'force-dynamic'

/**
 * Cron (#34):
 * - Primary exclusive window 3h → expire → broadcast annexes or relay-takeover mail
 * - Backup response window 3h → expire → relay-takeover when group exhausted
 */
export async function GET(request: NextRequest) {
  try {
    const configuredCronSecret = process.env.CRON_SECRET
    if (configuredCronSecret) {
      const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
      const headerToken = request.headers.get('x-cron-secret')?.trim()
      const queryToken = request.nextUrl.searchParams.get('cron_secret')?.trim()
      const providedToken = bearerToken || headerToken || queryToken

      if (!providedToken || providedToken !== configuredCronSecret) {
        return NextResponse.json({ error: 'Unauthorized cron call' }, { status: 401 })
      }
    }

    const supabase = createAdminClient()
    const result = await processExpiredPrimaryExclusiveWindows(supabase as any)

    if (result.processed === 0) {
      return NextResponse.json({
        success: true,
        expired: 0,
        forwarded: 0,
        notified: 0,
        backupsExpired: 0,
        message: `Aucune demande expirée (primary ${FALLBACK_EXCLUSIVE_WINDOW_HOURS}h / annexes ${FALLBACK_BACKUP_RESPONSE_WINDOW_HOURS}h)`,
      })
    }

    return NextResponse.json({
      success: true,
      processed: result.processed,
      expired: result.expired,
      forwarded: result.forwarded,
      notified: result.notified,
      backupsExpired: result.backupsExpired,
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erreur interne' },
      { status: 500 }
    )
  }
}
