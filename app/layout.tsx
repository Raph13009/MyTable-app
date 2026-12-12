import type { Metadata } from 'next'
import { headers } from 'next/headers'
import './globals.css'
import LocaleProvider from '@/components/LocaleProvider'
import GoogleTagManager from '@/components/analytics/GoogleTagManager'
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n'

export const metadata: Metadata = {
  title: 'MyTable - Chat + Booking',
  description: 'Plateforme de réservation et chat avec les chefs',
  // Booking app must stay out of Google; marketing site guidemytable.fr is separate.
  // noindex, but follow — links on these pages stay crawlable.
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
  icons: {
    icon: '/logo-cercle.ico',
    shortcut: '/logo-cercle.ico',
    apple: '/logo-cercle.ico',
  },
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    userScalable: true,
  },
}

function requestLocale(): Locale {
  const value = headers().get('x-gmt-locale')
  return isLocale(value) ? value : defaultLocale
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = requestLocale()
  return (
    <html lang={locale}>
      <body>
        <GoogleTagManager />
        <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  )
}

