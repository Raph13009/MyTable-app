import { notFound } from 'next/navigation'
import GlobalBookingForm from '@/components/GlobalBookingForm'
import {
  GLOBAL_SERVICE_COPY,
  isGlobalServiceSlug,
} from '@/lib/globalBookingRoutes'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: { service: string }
}

export function generateStaticParams() {
  return Object.keys(GLOBAL_SERVICE_COPY).map((service) => ({ service }))
}

export default function GlobalBookingServicePage({ params }: PageProps) {
  if (!isGlobalServiceSlug(params.service)) notFound()
  return <GlobalBookingForm serviceSlug={params.service} />
}
