import { notFound } from 'next/navigation'
import GlobalBookingForm from '@/components/GlobalBookingForm'
import {
  GLOBAL_SERVICE_COPY,
  isGlobalServiceSlug,
} from '@/lib/globalBookingRoutes'
import { parseEmbedSearchLocale } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: { service: string }
  searchParams?: { lang?: string | string[] }
}

export function generateStaticParams() {
  return Object.keys(GLOBAL_SERVICE_COPY).map((service) => ({ service }))
}

export default function GlobalBookingServicePage({ params, searchParams }: PageProps) {
  if (!isGlobalServiceSlug(params.service)) notFound()
  const initialLocale = parseEmbedSearchLocale(searchParams?.lang)
  return (
    <GlobalBookingForm serviceSlug={params.service} initialLocale={initialLocale} />
  )
}
