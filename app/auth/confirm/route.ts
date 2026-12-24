import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import { Database } from '@/types/database'
import { safeInternalPath } from '@/lib/passwordSetupEmail'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const tokenHash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type')
  const next = safeInternalPath(
    requestUrl.searchParams.get('next'),
    '/auth/reset-password'
  )

  const loginErrorUrl = new URL('/login', request.url)
  loginErrorUrl.searchParams.set('error', 'auth_failed')
  loginErrorUrl.searchParams.set(
    'details',
    'Le lien de création de mot de passe a expiré ou est invalide. Demandez-en un nouveau.'
  )

  if (!tokenHash || type !== 'recovery') {
    return NextResponse.redirect(loginErrorUrl)
  }

  const redirectUrl = new URL(next, request.url)
  let response = NextResponse.redirect(redirectUrl)

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          const nextResponse = NextResponse.redirect(redirectUrl)
          cookiesToSet.forEach(({ name, value, options }) => {
            nextResponse.cookies.set(name, value, {
              path: options?.path || '/',
              sameSite: (options?.sameSite || 'lax') as 'lax' | 'strict' | 'none',
              httpOnly: options?.httpOnly !== undefined ? options.httpOnly : false,
              secure:
                options?.secure !== undefined
                  ? options.secure
                  : process.env.NODE_ENV === 'production',
              maxAge: options?.maxAge,
              expires: options?.expires,
            })
          })
          response = nextResponse
        },
      },
    }
  )

  const { error } = await supabase.auth.verifyOtp({
    type: 'recovery',
    token_hash: tokenHash,
  })

  if (error) {
    console.error('[auth/confirm] verifyOtp error:', error.message)
    return NextResponse.redirect(loginErrorUrl)
  }

  return response
}
