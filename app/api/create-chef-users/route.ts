import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureAuthUserByEmail, findAuthUserByEmail } from '@/lib/authUsers'

/** Prevent static prerendering - mutates auth.users, must only run when explicitly requested */
export const dynamic = 'force-dynamic'

/**
 * Route API pour créer les utilisateurs auth.users pour les chefs existants
 * À appeler une fois pour migrer les chefs existants
 * GET /api/create-chef-users
 */
export async function GET() {
  try {
    const supabase = createAdminClient()

    // Récupérer tous les chefs
    const { data: chefs, error: chefsError } = await supabase
      .from('chefs')
      .select('email, name')

    if (chefsError || !chefs) {
      return NextResponse.json(
        { error: 'Erreur lors de la récupération des chefs' },
        { status: 500 }
      )
    }

    const results = []

    for (const chef of chefs) {
      try {
        const email = (chef as any).email as string
        const existingUser = await findAuthUserByEmail(supabase, email)
        const user = existingUser || (await ensureAuthUserByEmail(supabase, email))
        results.push({
          email,
          status: existingUser ? 'exists' : 'created',
          userId: user.id,
        })
      } catch (error: any) {
        results.push({
          email: (chef as any).email,
          status: 'error',
          error: error.message,
        })
      }
    }

    return NextResponse.json({
      success: true,
      results,
      total: chefs.length,
    })
  } catch (error: any) {
    console.error('Error creating chef users:', error)
    return NextResponse.json(
      { error: error.message || 'Une erreur est survenue' },
      { status: 500 }
    )
  }
}

