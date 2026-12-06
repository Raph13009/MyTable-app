/**
 * Lignes tarifaires menu (#28) : quantité entière par menu (adultes / enfants).
 * Legacy sans `menu_lines` → une ligne dérivée de menu_id + guests_count.
 */

export type BookingMenuLine = {
  menu_id: string | null
  name: string
  unit_price: number
  quantity: number
  /** Composition du menu (persistée pour sync client). */
  description?: string | null
}

export type BookingExtraLine = {
  name: string
  price: number
  quantity?: number
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const n = parseFloat(value)
    return Number.isFinite(n) ? n : fallback
  }
  return fallback
}

export function normalizeMenuLine(raw: unknown): BookingMenuLine | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const name = typeof row.name === 'string' ? row.name.trim() : ''
  const quantity = Math.floor(toNumber(row.quantity, NaN))
  const unit_price = toNumber(row.unit_price ?? row.price, NaN)
  if (!name || !Number.isFinite(quantity) || quantity < 1 || !Number.isFinite(unit_price) || unit_price < 0) {
    return null
  }
  const descriptionRaw = row.description
  const description =
    typeof descriptionRaw === 'string' && descriptionRaw.trim()
      ? descriptionRaw.trim()
      : null
  return {
    menu_id: typeof row.menu_id === 'string' ? row.menu_id : null,
    name,
    unit_price,
    quantity,
    ...(description ? { description } : {}),
  }
}

/** Legacy lines without quantity are invalid as multi-line; use deriveLegacyMenuLines. */
export function normalizeMenuLines(raw: unknown): BookingMenuLine[] {
  if (!Array.isArray(raw)) return []
  return raw.map(normalizeMenuLine).filter((line): line is BookingMenuLine => line !== null)
}

export function deriveLegacyMenuLines(opts: {
  menuId?: string | null
  menuName?: string | null
  menuPrice?: number | null
  menuDescription?: string | null
  guestsCount?: number | null
}): BookingMenuLine[] {
  const guests = Math.max(0, Math.floor(toNumber(opts.guestsCount, 0)))
  const unit_price = toNumber(opts.menuPrice, 0)
  const name = (opts.menuName || '').trim() || 'Menu'
  const description = (opts.menuDescription || '').trim() || null
  if (guests < 1) return []
  return [
    {
      menu_id: opts.menuId || null,
      name,
      unit_price,
      quantity: guests,
      ...(description ? { description } : {}),
    },
  ]
}

export function resolveBookingMenuLines(opts: {
  menuLines?: unknown
  menuId?: string | null
  menuName?: string | null
  menuPrice?: number | null
  menuDescription?: string | null
  guestsCount?: number | null
}): BookingMenuLine[] {
  const normalized = normalizeMenuLines(opts.menuLines)
  if (normalized.length > 0) {
    // Enrichir description manquante depuis le catalogue (sans écraser une valeur persistée).
    const catalogDescription = (opts.menuDescription || '').trim()
    if (!catalogDescription) return normalized
    return normalized.map((line) => {
      if (line.description) return line
      const sameMenu =
        (opts.menuId && line.menu_id === opts.menuId) ||
        (!!opts.menuName && line.name === opts.menuName)
      return sameMenu ? { ...line, description: catalogDescription } : line
    })
  }
  return deriveLegacyMenuLines(opts)
}

export function sumMenuLineQuantities(lines: BookingMenuLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

export function sumMenuLinesTotal(lines: BookingMenuLine[]): number {
  return lines.reduce((sum, line) => sum + line.unit_price * line.quantity, 0)
}

/** Extra line total: price × quantity (default quantity 1 for legacy). */
export function sumExtrasTotal(extras: BookingExtraLine[] | null | undefined): number {
  return (extras || []).reduce((sum, extra) => {
    const qty = Math.max(1, Math.floor(toNumber(extra.quantity, 1)))
    return sum + toNumber(extra.price, 0) * qty
  }, 0)
}

export function normalizeExtraLines(raw: unknown): BookingExtraLine[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const row = item as Record<string, unknown>
      const name = typeof row.name === 'string' ? row.name.trim() : ''
      const price = toNumber(row.price, NaN)
      if (!name || !Number.isFinite(price)) return null
      const quantityRaw = row.quantity
      const quantity =
        quantityRaw === undefined || quantityRaw === null
          ? 1
          : Math.floor(toNumber(quantityRaw, NaN))
      if (!Number.isFinite(quantity) || quantity < 1) return null
      return { name, price, quantity }
    })
    .filter((line): line is NonNullable<typeof line> => line !== null)
}
