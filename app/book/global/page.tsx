import GlobalBookingHub from '@/components/GlobalBookingHub'
import { parseEmbedSearchLocale } from '@/lib/i18n'

export const dynamic = 'force-dynamic'

type PageProps = {
  searchParams?: { lang?: string | string[] }
}

export default function GlobalBookingHubPage({ searchParams }: PageProps) {
  const initialLocale = parseEmbedSearchLocale(searchParams?.lang)
  return <GlobalBookingHub initialLocale={initialLocale} />
}
