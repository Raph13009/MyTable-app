import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ChefProfileMenu, ChefProfilePayload, MAX_CHEF_DISH_PHOTOS } from '@/lib/chefProfile'
import { normalizeMenuDetails } from '@/lib/menuDetails'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: { slug: string }
}

export async function GET(_request: Request, context: RouteContext) {
  const slug = decodeURIComponent(context.params.slug || '').trim()
  if (!slug) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }

  const supabase = createAdminClient()
  const chefSelectBase =
    'id, slug, name, city, profile_picture, primary_dish_photo, dish_photos, cuisine_style, cuisine_style_en, portrait_fr, portrait_en, availability_radius_km, min_guests, max_guests'
  const menusSelectFull =
    'menus(id, name, name_en, description, description_en, price, photo_url, sort_order, details)'
  const menusSelectPartial = 'menus(id, name, name_en, description, description_en, price, details)'
  const menusSelectLegacy = 'menus(id, name, description, price)'

  let { data, error } = await (supabase.from('chefs') as any)
    .select(`${chefSelectBase}, ${menusSelectFull}`)
    .eq('slug', slug)
    .eq('is_publicly_visible', true)
    .maybeSingle()

  // Hosted DB may lag migrations — fall back gracefully.
  if (error && /photo_url|sort_order/i.test(error.message || '')) {
    ;({ data, error } = await (supabase.from('chefs') as any)
      .select(`${chefSelectBase}, ${menusSelectPartial}`)
      .eq('slug', slug)
      .eq('is_publicly_visible', true)
      .maybeSingle())
  }
  if (error && /details|name_en|description_en/i.test(error.message || '')) {
    ;({ data, error } = await (supabase.from('chefs') as any)
      .select(`${chefSelectBase}, ${menusSelectLegacy}`)
      .eq('slug', slug)
      .eq('is_publicly_visible', true)
      .maybeSingle())
  }

  if (error) {
    console.error('[chef-profile] Failed to load chef:', error.message)
    return NextResponse.json({ error: 'load_failed' }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }

  const dishPhotos = Array.isArray(data.dish_photos)
    ? data.dish_photos
        .filter((value: unknown): value is string => typeof value === 'string' && value.trim().length > 0)
        .map((value: string) => value.trim())
        .slice(0, MAX_CHEF_DISH_PHOTOS)
    : []

  const menus: ChefProfileMenu[] = (Array.isArray(data.menus) ? data.menus : [])
    .map((menu: any) => {
      const name = typeof menu?.name === 'string' ? menu.name.trim() : ''
      if (!name) return null
      const rawPrice = menu?.price
      const parsed = typeof rawPrice === 'number' ? rawPrice : Number.parseFloat(String(rawPrice ?? ''))
      const details = normalizeMenuDetails(menu?.details)
      const sortOrder =
        typeof menu?.sort_order === 'number' && Number.isFinite(menu.sort_order)
          ? menu.sort_order
          : Number.MAX_SAFE_INTEGER
      return {
        id: String(menu.id || `${name}-${parsed}`),
        name,
        nameEn:
          typeof menu?.name_en === 'string' && menu.name_en.trim() ? menu.name_en.trim() : null,
        description:
          typeof menu?.description === 'string' && menu.description.trim()
            ? menu.description.trim()
            : null,
        descriptionEn:
          typeof menu?.description_en === 'string' && menu.description_en.trim()
            ? menu.description_en.trim()
            : null,
        price: Number.isFinite(parsed) ? parsed : null,
        photoUrl:
          typeof menu?.photo_url === 'string' && menu.photo_url.trim()
            ? menu.photo_url.trim()
            : null,
        details: details.length > 0 ? details : null,
        _sortOrder: sortOrder,
      }
    })
    .filter(Boolean)
    .sort((a: any, b: any) => a._sortOrder - b._sortOrder)
    .map(({ _sortOrder, ...menu }: any) => menu as ChefProfileMenu)

  const priced = menus
    .map((menu) => menu.price)
    .filter((price): price is number => typeof price === 'number' && Number.isFinite(price))
  const minPrice = priced.length > 0 ? Math.min(...priced) : null

  const payload: ChefProfilePayload = {
    id: String(data.id),
    slug: String(data.slug),
    name: data.name || 'Chef',
    city: typeof data.city === 'string' && data.city.trim() ? data.city.trim() : null,
    profilePicture: typeof data.profile_picture === 'string' && data.profile_picture.trim() ? data.profile_picture.trim() : null,
    primaryDishPhoto:
      typeof data.primary_dish_photo === 'string' && data.primary_dish_photo.trim()
        ? data.primary_dish_photo.trim()
        : null,
    dishPhotos,
    cuisineType: data.cuisine_style || null,
    cuisineTypeEn: data.cuisine_style_en || null,
    portraitFr: typeof data.portrait_fr === 'string' && data.portrait_fr.trim() ? data.portrait_fr.trim() : null,
    portraitEn: typeof data.portrait_en === 'string' && data.portrait_en.trim() ? data.portrait_en.trim() : null,
    availabilityRadiusKm:
      typeof data.availability_radius_km === 'number' && Number.isFinite(data.availability_radius_km)
        ? data.availability_radius_km
        : null,
    minGuests: typeof data.min_guests === 'number' && Number.isFinite(data.min_guests) ? data.min_guests : null,
    maxGuests: typeof data.max_guests === 'number' && Number.isFinite(data.max_guests) ? data.max_guests : null,
    minPrice,
    menus,
  }

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'private, max-age=30',
    },
  })
}
