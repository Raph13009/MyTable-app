import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  ensureAuthUserByEmail,
  findAuthUserByEmail,
  normalizeAuthEmail,
} from '@/lib/authUsers'
import { sendPasswordSetupEmail } from '@/lib/passwordSetupEmail'

export const dynamic = 'force-dynamic'

const GENERIC_SUCCESS = {
  success: true,
  message:
    'Si un compte existe pour cet email, un lien de création de mot de passe vient d’être envoyé.',
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const email = normalizeAuthEmail(typeof body.email === 'string' ? body.email : '')
    const next = typeof body.next === 'string' ? body.next : '/dashboard'

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Email requis' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()
    let user = await findAuthUserByEmail(supabase, email)

    if (!user) {
      const { data: chef } = await supabase
        .from('chefs')
        .select('email')
        .ilike('email', email)
        .maybeSingle()

      if (!chef) {
        return NextResponse.json(GENERIC_SUCCESS)
      }

      user = await ensureAuthUserByEmail(supabase, email)
    }

    const recoverySentAt = user.recovery_sent_at
      ? new Date(user.recovery_sent_at).getTime()
      : 0
    if (recoverySentAt && Date.now() - recoverySentAt < 60_000) {
      return NextResponse.json(GENERIC_SUCCESS)
    }

    await sendPasswordSetupEmail({
      supabase,
      email,
      next,
    })

    return NextResponse.json(GENERIC_SUCCESS)
  } catch (error: any) {
    console.error('[password-setup] Failed to send setup email:', error)
    return NextResponse.json(
      { error: error?.message || 'Impossible d’envoyer l’email' },
      { status: 500 }
    )
  }
}
