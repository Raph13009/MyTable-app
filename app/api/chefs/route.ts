import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureUniqueChefSlug } from '@/lib/chef-slug'
import { ensureAuthUserByEmail } from '@/lib/authUsers'

/**
 * Route API pour créer un chef
 * POST /api/chefs
 * Body: { slug, name, email, phone?, city?, postal_code? }
 * 
 * Crée automatiquement l'utilisateur auth.users pour le chef
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { slug, name, email, phone, city, postal_code } = body

    // Validation
    if (!slug || !name || !email) {
      return NextResponse.json(
        { error: 'slug, name et email sont requis' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()
    const uniqueSlug = await ensureUniqueChefSlug(supabase, slug)

    // Créer l'utilisateur auth pour le chef
    let chefUserId: string | null = null
    try {
      const chefUser = await ensureAuthUserByEmail(supabase, email)
      chefUserId = chefUser.id
    } catch (error: any) {
      return NextResponse.json(
        { error: `Erreur lors de la création de l'utilisateur auth: ${error.message}` },
        { status: 500 }
      )
    }

    // Créer le chef dans la table chefs
    const { data: chef, error: chefError } = await supabase
      .from('chefs')
      .insert({
        slug: uniqueSlug,
        name,
        email,
        phone: phone || null,
        city: city || null,
        postal_code: postal_code || null,
      } as any)
      .select()
      .single()

    if (chefError || !chef) {
      // Si erreur, supprimer l'utilisateur auth créé (rollback)
      if (chefUserId) {
        await supabase.auth.admin.deleteUser(chefUserId)
      }
      return NextResponse.json(
        { error: `Erreur lors de la création du chef: ${chefError?.message || 'Unknown error'}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      chef: {
        ...(chef as any),
        auth_user_id: chefUserId,
      },
    })
  } catch (error: any) {
    console.error('Error creating chef:', error)
    return NextResponse.json(
      { error: error.message || 'Une erreur est survenue' },
      { status: 500 }
    )
  }
}
