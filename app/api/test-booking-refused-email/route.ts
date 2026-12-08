import { NextRequest, NextResponse } from 'next/server'
import { sendEmail } from '@/lib/email'
import {
  buildBookingRelayTakeoverToClientHtml,
  getBookingRelayTakeoverSubject,
} from '@/lib/bookingRelayTakeoverEmail'
import { getBaseUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/**
 * Envoie un email de test « Nous prenons le relais » (refus / expiration).
 * Protégé comme les crons si CRON_SECRET est défini.
 * Query: ?to=...&lang=en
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
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
    }

    const to =
      request.nextUrl.searchParams.get('to')?.trim() || 'raphaellevy027@gmail.com'
    const lang = request.nextUrl.searchParams.get('lang')?.trim() === 'en' ? 'en' : 'fr'
    const baseUrl = getBaseUrl()

    /** Optionnel : expéditeur explicite (sinon RESEND_FROM ou contact@guidemytable.fr). */
    const testFrom = process.env.RESEND_TEST_FROM?.trim()

    await sendEmail({
      to,
      subject: getBookingRelayTakeoverSubject(lang),
      html: buildBookingRelayTakeoverToClientHtml('Raphael', baseUrl, lang),
      ...(testFrom ? { from: testFrom } : {}),
    })

    return NextResponse.json({
      success: true,
      to,
      lang,
      subject: getBookingRelayTakeoverSubject(lang),
      from: testFrom || process.env.RESEND_FROM || 'MyTable <contact@guidemytable.fr>',
    })
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
