/**
 * Structured chef menu details (profile + admin).
 * Stored as JSONB on menus.details — null/empty keeps legacy description-only menus working.
 */

export const MAX_MENUS_PER_CHEF = 4

export const MENU_CATEGORY_KEYS = [
  'aperitifs',
  'mise_en_bouche',
  'entree',
  'plat',
  'poisson',
  'viande',
  'fromage',
  'dessert',
  'mignardises',
] as const

export type MenuCategoryKey = (typeof MENU_CATEGORY_KEYS)[number]
export type MenuSelectionMode = 'included' | 'choice'

export type MenuDetailItem = {
  name_fr: string
  name_en: string
}

export type MenuDetailCategory = {
  key: MenuCategoryKey
  selection: MenuSelectionMode
  items: MenuDetailItem[]
}

export const MENU_CATEGORY_LABELS: Record<MenuCategoryKey, { fr: string; en: string }> = {
  aperitifs: { fr: 'Apéritifs', en: 'Aperitifs' },
  mise_en_bouche: { fr: 'Mise en bouche', en: 'Amuse-bouche' },
  entree: { fr: 'Entrée', en: 'Starter' },
  plat: { fr: 'Plat', en: 'Main course' },
  poisson: { fr: 'Poisson', en: 'Fish' },
  viande: { fr: 'Viande', en: 'Meat' },
  fromage: { fr: 'Fromage', en: 'Cheese' },
  dessert: { fr: 'Dessert', en: 'Dessert' },
  mignardises: { fr: 'Mignardises', en: 'Petits fours' },
}

const CATEGORY_KEY_SET = new Set<string>(MENU_CATEGORY_KEYS)

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function isMenuCategoryKey(value: unknown): value is MenuCategoryKey {
  return typeof value === 'string' && CATEGORY_KEY_SET.has(value)
}

export function resolveLocalizedText(
  fr: string | null | undefined,
  en: string | null | undefined,
  locale: string
): string | null {
  const frText = asTrimmedString(fr)
  const enText = asTrimmedString(en)
  if (locale === 'en') return enText || frText || null
  return frText || enText || null
}

export function categoryLabel(key: MenuCategoryKey, locale: string): string {
  const labels = MENU_CATEGORY_LABELS[key]
  return locale === 'en' ? labels.en : labels.fr
}

/** Normalize unknown JSON into a clean details array (empty categories dropped). */
export function normalizeMenuDetails(raw: unknown): MenuDetailCategory[] {
  if (!Array.isArray(raw)) return []

  const seen = new Set<MenuCategoryKey>()
  const out: MenuDetailCategory[] = []

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    if (!isMenuCategoryKey(record.key)) continue
    if (seen.has(record.key)) continue

    const selection: MenuSelectionMode = record.selection === 'choice' ? 'choice' : 'included'
    const itemsRaw = Array.isArray(record.items) ? record.items : []
    const items: MenuDetailItem[] = []

    for (const item of itemsRaw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const name_fr = asTrimmedString(row.name_fr)
      const name_en = asTrimmedString(row.name_en)
      if (!name_fr && !name_en) continue
      items.push({ name_fr, name_en })
    }

    if (items.length === 0) continue
    seen.add(record.key)
    out.push({ key: record.key, selection, items })
  }

  return out
}

export function menuDetailsForStorage(raw: unknown): MenuDetailCategory[] | null {
  const normalized = normalizeMenuDetails(raw)
  return normalized.length > 0 ? normalized : null
}

export type NormalizedChefMenu = {
  name: string
  name_en: string | null
  description: string | null
  description_en: string | null
  price: number | null
  photo_url: string | null
  sort_order: number
  details: MenuDetailCategory[] | null
  key: string
}

/** Normalize admin/API menu payloads; enforces max menus and drops empty names. */
export function normalizeChefMenusPayload(menus: unknown, max = MAX_MENUS_PER_CHEF): NormalizedChefMenu[] {
  if (!Array.isArray(menus)) return []

  const normalized = menus
    .map((menu: any, index: number) => {
      const name = asTrimmedString(menu?.name)
      if (!name) return null
      const name_en = asTrimmedString(menu?.name_en) || null
      const description = asTrimmedString(menu?.description) || null
      const description_en = asTrimmedString(menu?.description_en) || null
      const photo_url = asTrimmedString(menu?.photo_url) || null
      const rawPrice = menu?.price
      const priceNumber =
        rawPrice === null || rawPrice === undefined || rawPrice === ''
          ? null
          : Number.parseFloat(String(rawPrice))
      const price = Number.isFinite(priceNumber) ? priceNumber : null
      const rawOrder = menu?.sort_order
      const orderNumber =
        rawOrder === null || rawOrder === undefined || rawOrder === ''
          ? index
          : Number.parseInt(String(rawOrder), 10)
      const sort_order = Number.isFinite(orderNumber) ? orderNumber : index
      const details = menuDetailsForStorage(menu?.details)
      return {
        name,
        name_en,
        description,
        description_en,
        price,
        photo_url,
        sort_order,
        details,
        key: `${name}__${name_en || ''}__${description || ''}__${description_en || ''}__${price ?? ''}__${photo_url || ''}__${JSON.stringify(details)}`,
      } satisfies NormalizedChefMenu
    })
    .filter((menu): menu is NormalizedChefMenu => !!menu)

  const seen = new Set<string>()
  const deduped = normalized.filter((menu) => {
    if (seen.has(menu.key)) return false
    seen.add(menu.key)
    return true
  })

  return deduped
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, max)
    .map((menu, index) => ({ ...menu, sort_order: index }))
}
