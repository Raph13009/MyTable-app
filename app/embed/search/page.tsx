import type { Metadata } from 'next'
import { EmbedLocationSearch } from '@/components/explore/EmbedLocationSearch'

export const metadata: Metadata = {
  title: 'Recherche de lieu | Guide My Table',
  // Inherit app-wide noindex; keep follow consistent with root layout.
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
}

export default function EmbedSearchPage() {
  return <EmbedLocationSearch />
}
