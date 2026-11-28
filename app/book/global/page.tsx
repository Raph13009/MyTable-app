import GlobalBookingForm from '@/components/GlobalBookingForm'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default function GlobalBookingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-neutral-50">
      <header className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
        <Link href="/" className="text-sm font-semibold text-black">
          MyTable
        </Link>
        <LanguageSwitcher />
      </header>
      <GlobalBookingForm />
    </div>
  )
}
