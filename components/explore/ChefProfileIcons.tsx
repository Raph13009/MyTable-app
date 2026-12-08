/** Profile fact-row icons for ChefProfilePanel. */

import type { ReactNode } from 'react'

export function FactIcon({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#D4B014] bg-white">
      <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="#1A2332" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  )
}

export function VerifiedIcon() {
  return (
    <svg className="h-3.5 w-3.5 text-[#34C759]" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />
    </svg>
  )
}

export function IconIngredients() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3c4 3 7 6.5 7 11a7 7 0 11-14 0c0-4.5 3-8 7-11z" strokeLinejoin="round" />
    </svg>
  )
}

export function IconService() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 14h16v3a3 3 0 01-3 3H7a3 3 0 01-3-3v-3z" />
      <path d="M6 14V9a6 6 0 0112 0v5" strokeLinecap="round" />
    </svg>
  )
}

export function IconKitchen() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h16M7 20V10h10v10M9 10V6a3 3 0 016 0v4" strokeLinecap="round" />
    </svg>
  )
}

export function IconAllergies() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3l9 16H3L12 3z" strokeLinejoin="round" />
      <path d="M12 10v4M12 17h.01" strokeLinecap="round" />
    </svg>
  )
}

export function IconPayment() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
    </svg>
  )
}

export function IconCancel() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" strokeLinecap="round" />
    </svg>
  )
}
