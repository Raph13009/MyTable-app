'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { AlertCircle, CheckCircle2, Loader2, Search, X } from 'lucide-react'
import { getOptimizedSupabaseImageUrl } from '@/lib/image-utils'
import type { StatusTone } from '@/lib/admin/format'

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

/* ───────────── Layout ───────────── */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        'rounded-xl border border-[#E3E8EE] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
        className
      )}
    >
      {children}
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-[#0A2540]">{title}</h1>
        {description && <p className="mt-1 text-sm text-[#697386]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pb-3 pt-4">
      <h2 className="text-sm font-semibold text-[#0A2540]">{children}</h2>
      {aside}
    </div>
  )
}

/* ───────────── Controls ───────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[#FBCF03] text-[#111] hover:bg-[#E9BF00] border border-[#E0B800] shadow-sm',
  secondary: 'bg-white text-[#0A2540] hover:bg-[#F6F8FA] border border-[#D5DBE1] shadow-sm',
  ghost: 'bg-transparent text-[#425466] hover:bg-[#EEF1F5] border border-transparent',
  danger: 'bg-white text-red-600 hover:bg-red-50 border border-red-200 shadow-sm',
}

export function Button({
  variant = 'secondary',
  loading,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  loading?: boolean
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx(
        'inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#697386] transition hover:bg-[#EEF1F5] hover:text-[#0A2540] disabled:opacity-40',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}) {
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8792A2]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-[#D5DBE1] bg-white pl-9 pr-3 text-sm text-[#0A2540] shadow-sm outline-none transition placeholder:text-[#8792A2] focus:border-[#FBCF03] focus:ring-2 focus:ring-[#FBCF03]/30"
      />
    </div>
  )
}

export function FilterTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-px">
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cx(
              'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition',
              active
                ? 'bg-[#0A2540] text-white'
                : 'bg-white text-[#425466] ring-1 ring-inset ring-[#D5DBE1] hover:bg-[#F6F8FA]'
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className={cx('text-xs tabular-nums', active ? 'text-white/70' : 'text-[#8792A2]')}>
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ───────────── Display ───────────── */

const BADGE_TONES: Record<StatusTone, { wrap: string; dot: string }> = {
  neutral: { wrap: 'bg-[#EEF1F5] text-[#425466]', dot: 'bg-[#8792A2]' },
  success: { wrap: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  warning: { wrap: 'bg-orange-50 text-orange-700', dot: 'bg-orange-500' },
  danger: { wrap: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
  info: { wrap: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' },
  brand: { wrap: 'bg-[#FFF6CC] text-[#7A5B00]', dot: 'bg-[#FBCF03]' },
}

export function Badge({ tone = 'neutral', children }: { tone?: StatusTone; children: ReactNode }) {
  const t = BADGE_TONES[tone]
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        t.wrap
      )}
    >
      <span className={cx('h-1.5 w-1.5 rounded-full', t.dot)} />
      {children}
    </span>
  )
}

export function Avatar({
  name,
  src,
  size = 36,
}: {
  name: string
  src?: string | null
  size?: number
}) {
  const optimized = getOptimizedSupabaseImageUrl(src ?? null, size * 3, 70, true)
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFF6CC] text-xs font-semibold text-[#7A5B00]"
      style={{ width: size, height: size }}
    >
      {optimized ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={optimized}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        initials || '?'
      )}
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-md bg-[#EEF1F5]', className)} />
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#EEF1F5]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F6F8FA] text-[#8792A2]">
        {icon}
      </div>
      <p className="text-sm font-semibold text-[#0A2540]">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-[#697386]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<AlertCircle className="h-5 w-5 text-red-500" />}
      title="Impossible de charger les données"
      description={message}
      action={onRetry && <Button onClick={onRetry}>Réessayer</Button>}
    />
  )
}

/* ───────────── Modal ───────────── */

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0A2540]/40 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold text-[#0A2540]">{title}</h3>
          <IconButton label="Fermer" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#697386]">{description}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={onClose}>Annuler</Button>
          <Button
            variant="primary"
            className="!border-red-600 !bg-red-600 !text-white hover:!bg-red-700"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ───────────── Toasts ───────────── */

type Toast = { id: number; message: string; tone: 'success' | 'error' }
const ToastContext = createContext<(message: string, tone?: Toast['tone']) => void>(() => undefined)

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, tone }])
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-center gap-2 rounded-lg bg-[#0A2540] px-4 py-2.5 text-sm font-medium text-white shadow-xl"
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-400" />
            )}
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

/* ───────────── Hooks ───────────── */

export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}
