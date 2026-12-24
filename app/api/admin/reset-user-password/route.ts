import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  ensureAuthUserByEmail,
  findAuthUserByEmail,
  normalizeAuthEmail,
} from '@/lib/authUsers'
import { sendPasswordSetupEmail } from '@/lib/passwordSetupEmail'

export const dynamic = 'force-dynamic'

const ADMIN_UID = '8d154623-1aba-475c-9a7b-9ab39f3f84d2'

/**
 * Admin API to check user status and send password reset link
 * GET /api/admin/reset-user-password?email=user@example.com
 */
export async function GET(request: NextRequest) {
  try {
    const sessionClient = await createClient()
    const { data: { user: adminUser }, error: adminError } = await sessionClient.auth.getUser()
    if (adminError || !adminUser || adminUser.id !== ADMIN_UID) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const email = normalizeAuthEmail(searchParams.get('email') || '')

    if (!email) {
      return NextResponse.json(
        { error: 'Email parameter is required' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()
    let user = await findAuthUserByEmail(supabase, email)

    if (!user) {
      const { data: chefData, error: chefError } = await supabase
        .from('chefs')
        .select('email, name, last_name')
        .ilike('email', email)
        .maybeSingle()

      if (chefError || !chefData) {
        return NextResponse.json({
          exists: false,
          message: 'User not found in auth.users or chefs table',
          email,
        })
      }

      const chefEmail = normalizeAuthEmail((chefData as any).email as string)
      user = await ensureAuthUserByEmail(supabase, chefEmail)
      await sendPasswordSetupEmail({
        supabase,
        email: chefEmail,
        next: '/dashboard',
      })

      return NextResponse.json({
        exists: false,
        created: true,
        userId: user.id,
        email: chefEmail,
        success: true,
        message: `Compte créé et email de mot de passe envoyé à ${chefEmail}`,
        chefData,
      })
    }

    const userInfo = {
      id: user.id,
      email: user.email,
      emailConfirmed: user.email_confirmed_at !== null,
      createdAt: user.created_at,
      lastSignIn: user.last_sign_in_at,
      identities: user.identities?.map(i => ({
        provider: i.provider,
        created_at: i.created_at,
      })),
    }

    await sendPasswordSetupEmail({
      supabase,
      email: user.email || email,
      next: '/dashboard',
    })

    return NextResponse.json({
      success: true,
      exists: true,
      userInfo,
      message: `Password reset email sent to ${email}`,
      instructions: 'The user should check their email (including spam folder) for a password reset link.',
    })
  } catch (error: any) {
    console.error('[reset-user-password] Unexpected error:', error)
    return NextResponse.json(
      { error: 'Unexpected error', details: error.message },
      { status: 500 }
    )
  }
}
