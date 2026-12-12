import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import {
  APP_LOCALE_COOKIE,
  resolveIncomingLocale,
  WP_LANG_COOKIE,
} from '@/lib/i18n'

export async function middleware(request: NextRequest) {
  // Force HTTPS in production
  if (process.env.NODE_ENV === 'production') {
    const url = request.nextUrl.clone()
    const protocol = request.headers.get('x-forwarded-proto') || url.protocol
    
    // If request is HTTP, redirect to HTTPS
    if (protocol === 'http:' && !url.hostname.includes('localhost')) {
      url.protocol = 'https:'
      return NextResponse.redirect(url, 301)
    }
  }

  const locale = resolveIncomingLocale({
    langParam: request.nextUrl.searchParams.get('lang'),
    referer: request.headers.get('referer'),
    wpLangCookie: request.cookies.get(WP_LANG_COOKIE)?.value,
    appLocaleCookie: request.cookies.get(APP_LOCALE_COOKIE)?.value,
  })

  const requestHeaders = new Headers(request.headers)
  if (locale) requestHeaders.set('x-gmt-locale', locale)

  const response = await updateSession(request, requestHeaders)
  if (locale) {
    response.cookies.set(APP_LOCALE_COOKIE, locale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: false,
    })
  }
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

