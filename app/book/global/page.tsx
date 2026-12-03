import Link from 'next/link'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { GLOBAL_SERVICE_COPY, GLOBAL_SERVICE_SLUGS } from '@/lib/globalBookingRoutes'

export const dynamic = 'force-dynamic'

export default function GlobalBookingHubPage() {
  return (
    <div className="min-h-screen bg-[#FCFCFA]">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-black/15 bg-[#FBCF03] shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
        <div className="relative mx-auto flex max-w-4xl items-center justify-center px-4 py-2.5 sm:py-3.5">
          <img
            src="/logo-banner.jpeg"
            alt="MyTable"
            className="h-10 w-auto object-contain sm:h-12"
          />
          <div className="absolute right-4 top-1/2 -translate-y-1/2 sm:right-6">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-16 pt-[5.5rem] sm:px-6 sm:pt-28">
        <div className="mb-10 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
            MyTable
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
            Trouver un chef
          </h1>
          <p className="mt-3 text-base leading-relaxed text-neutral-600 sm:text-lg">
            Choisissez votre expérience. Nous contactons jusqu’à 3 chefs adaptés — sans nommer un
            profil à l’avance.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {GLOBAL_SERVICE_SLUGS.map((slug) => {
            const copy = GLOBAL_SERVICE_COPY[slug]
            return (
              <Link
                key={slug}
                href={`/book/global/${slug}`}
                className="group relative overflow-hidden rounded-[24px] border border-black/5 bg-white p-6 shadow-[0_14px_40px_rgba(26,35,50,0.07)] transition hover:-translate-y-1 hover:shadow-[0_20px_48px_rgba(26,35,50,0.12)]"
              >
                <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#FBCF03]/30 blur-2xl transition group-hover:bg-[#FBCF03]/45" />
                <p className="relative text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                  Dès {copy.minBudget} €
                </p>
                <h2 className="relative mt-3 text-xl font-semibold text-neutral-950">
                  {copy.titleFr}
                </h2>
                <p className="relative mt-2 text-sm leading-relaxed text-neutral-600">
                  {copy.subtitleFr}
                </p>
                <span className="relative mt-6 inline-flex items-center gap-2 text-sm font-semibold text-neutral-900">
                  Continuer
                  <span className="transition group-hover:translate-x-0.5">→</span>
                </span>
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}
