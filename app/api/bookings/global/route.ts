import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { sendEmail } from '@/lib/email'
import { BOOKING_FALLBACK_RADIUS_KM, boundingBoxForRadiusKm } from '@/lib/geo'
import {
  GLOBAL_MAX_MATCHED_CHEFS,
  selectTopGlobalChefs,
  validateGlobalBudget,
  type GlobalMatchCandidate,
  type GlobalServiceType,
} from '@/lib/globalBooking'
import { createGlobalBookingsForChefs } from '@/lib/createGlobalBookings'
import { geocodeBookingAddress } from '@/lib/geocodeBookingAddress'

export const dynamic = 'force-dynamic'

const OPS_EMAIL = process.env.MYTABLE_OPS_ALERT_EMAIL?.trim() || 'contact@guidemytable.fr'

export async function POST(request: NextRequest) {
  try {
    const supabaseAuth = await createClient()
    const {
      data: { user },
    } = await supabaseAuth.auth.getUser()
    if (!user?.email) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    const body = await request.json()
    const serviceType = body.serviceType as GlobalServiceType
    if (!serviceType || !(serviceType in { repas_domicile: 1, cours_cuisine: 1, mise_en_demeure: 1 })) {
      return NextResponse.json({ error: 'serviceType invalide' }, { status: 400 })
    }

    const budgetMax = Number(body.budget)
    const budgetCheck = validateGlobalBudget(serviceType, budgetMax)
    if (!budgetCheck.ok) {
      return NextResponse.json(
        { error: `Budget minimum : ${budgetCheck.min} €` },
        { status: 400 }
      )
    }

    const guestsCount = Math.max(1, Math.floor(Number(body.guestsCount) || 1))
    const firstName = String(body.firstName || '').trim()
    // Nom complet d’un seul mot (ex. « Test ») → lastName optionnel côté UI
    const lastName = String(body.lastName || '').trim() || '—'
    const phone = String(body.phone || '').trim()
    const city = String(body.city || '').trim()
    const postalCode = String(body.postalCode || '').trim()

    if (!firstName || !phone || !city || !postalCode) {
      return NextResponse.json({ error: 'Champs obligatoires manquants' }, { status: 400 })
    }

    let latitude = body.eventLatitude != null ? Number(body.eventLatitude) : null
    let longitude = body.eventLongitude != null ? Number(body.eventLongitude) : null
    let fullAddress = body.fullAddress || null

    if ((latitude == null || longitude == null) && (fullAddress || city)) {
      try {
        const geocoded = await geocodeBookingAddress({
          fullAddress: fullAddress || undefined,
          city,
          postalCode,
        })
        if (geocoded) {
          latitude = geocoded.latitude
          longitude = geocoded.longitude
        }
      } catch {
        /* geocode optional */
      }
    }

    if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json(
        { error: 'Adresse / coordonnées requises pour le matching' },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()
    const radiusKm = BOOKING_FALLBACK_RADIUS_KM
    const box = boundingBoxForRadiusKm(latitude, longitude, radiusKm)

    const { data: chefRows, error: chefsError } = await supabase
      .from('chefs')
      .select(
        'id, name, email, phone, latitude, longitude, min_guests, max_guests, availability_radius_km, is_publicly_visible'
      )
      .eq('is_publicly_visible', true)
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .gte('latitude', box.minLat)
      .lte('latitude', box.maxLat)
      .gte('longitude', box.minLon)
      .lte('longitude', box.maxLon)

    if (chefsError) {
      console.error('[bookings/global] chefs', chefsError)
      return NextResponse.json({ error: 'Erreur matching' }, { status: 500 })
    }

    const chefIds = (chefRows || []).map((c: any) => c.id)
    const cheapestByChef = new Map<string, number>()
    if (chefIds.length > 0 && serviceType === 'repas_domicile') {
      const { data: menus } = await supabase
        .from('menus')
        .select('chef_id, price')
        .in('chef_id', chefIds)
      for (const m of (menus || []) as any[]) {
        const price = m.price != null ? Number(m.price) : NaN
        if (!Number.isFinite(price)) continue
        const prev = cheapestByChef.get((m as any).chef_id)
        if (prev == null || price < prev) cheapestByChef.set((m as any).chef_id, price)
      }
    }

    const candidates: GlobalMatchCandidate[] = (chefRows || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      latitude: Number(c.latitude),
      longitude: Number(c.longitude),
      min_guests: c.min_guests,
      max_guests: c.max_guests,
      availability_radius_km: c.availability_radius_km,
      cheapestMenuPrice:
        serviceType === 'repas_domicile'
          ? cheapestByChef.get(c.id) ?? null
          : budgetMax,
    }))

    const top = selectTopGlobalChefs(
      candidates,
      {
        serviceType,
        budgetMax,
        guestsCount,
        latitude,
        longitude,
        radiusKm,
      },
      GLOBAL_MAX_MATCHED_CHEFS
    )

    if (top.length === 0) {
      try {
        await sendEmail({
          to: OPS_EMAIL,
          subject: `[MyTable] Demande globale sans chef — ${city}`,
          html: `<p>Aucune correspondance pour ${firstName} ${lastName} (${user.email}).</p>
            <ul><li>Service: ${serviceType}</li><li>Budget: ${budgetMax}</li>
            <li>Convives: ${guestsCount}</li><li>Ville: ${city}</li></ul>`,
        })
      } catch (e) {
        console.error('[bookings/global] ops alert failed', e)
      }
      return NextResponse.json({
        success: true,
        matched: 0,
        message: 'Demande enregistrée — notre équipe vous recontacte',
      })
    }

    const { groupId, bookingIds } = await createGlobalBookingsForChefs(
      supabase as any,
      {
        firstName,
        lastName,
        email: user.email,
        phone,
        serviceType,
        city,
        postalCode,
        fullAddress,
        eventLatitude: latitude,
        eventLongitude: longitude,
        guestsCount,
        childrenCount: Number(body.childrenCount) || 0,
        bookingDate: body.bookingDate || null,
        isDateFlexible: Boolean(body.isDateFlexible),
        alternativeDates: Array.isArray(body.alternativeDates) ? body.alternativeDates : [],
        mealTime: body.mealTime || null,
        budget: budgetMax,
        courseTopic: body.courseTopic || null,
        selectedDates: Array.isArray(body.selectedDates) ? body.selectedDates : null,
        mealOptions: body.mealOptions || null,
        notes: body.notes || null,
        locale: body.locale === 'en' ? 'en' : 'fr',
      },
      top.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
      }))
    )

    return NextResponse.json({
      success: true,
      matched: bookingIds.length,
      groupId,
      bookingIds,
    })
  } catch (error: any) {
    console.error('[bookings/global]', error)
    return NextResponse.json({ error: error?.message || 'Erreur interne' }, { status: 500 })
  }
}
