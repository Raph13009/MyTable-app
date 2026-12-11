import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  budgetRankScore,
  estimateBookingAmount,
  guestsRankScore,
  selectTopGlobalChefs,
  validateGlobalBudget,
  withGlobalMarker,
  withLocaleMarker,
  getLocaleFromBookingNotes,
  stripGlobalMarker,
  isGlobalBookingNotes,
  GLOBAL_BUDGET_FLOOR_EUR,
} from '../globalBooking'
import { emailTemplates } from '../email'
import { calculateBookingTotal } from '../bookingCalculations'

describe('globalBooking', () => {
  it('validates service thresholds', () => {
    assert.equal(validateGlobalBudget('repas_domicile', 70).ok, true)
    assert.equal(validateGlobalBudget('repas_domicile', 69).ok, false)
    assert.equal(validateGlobalBudget('cours_cuisine', 60).ok, true)
    assert.equal(validateGlobalBudget('mise_en_demeure', 250).ok, true)
  })

  it('prefers menus under client budget', () => {
    assert.ok(budgetRankScore(50, 80) < budgetRankScore(90, 80))
  })

  it('uses ~60€ floor instead of excluding over-budget menus', () => {
    const over = budgetRankScore(100, 50, GLOBAL_BUDGET_FLOOR_EUR)
    const under = budgetRankScore(45, 50, GLOBAL_BUDGET_FLOOR_EUR)
    assert.ok(under < over)
    assert.ok(over >= 1000)
  })

  it('ranks budget then distance then guests', () => {
    const base = {
      email: null as string | null,
      phone: null as string | null,
      availability_radius_km: null as number | null,
      min_guests: 2,
      max_guests: 12,
    }
    // Client near (48.87, 2.33) Paris
    const chefs = [
      {
        ...base,
        id: 'far-cheap',
        name: 'Far',
        latitude: 48.87,
        longitude: 2.5,
        cheapestMenuPrice: 40,
      },
      {
        ...base,
        id: 'near-ok',
        name: 'Near',
        latitude: 48.87,
        longitude: 2.34,
        cheapestMenuPrice: 55,
      },
      {
        ...base,
        id: 'near-expensive',
        name: 'Exp',
        latitude: 48.87,
        longitude: 2.331,
        cheapestMenuPrice: 200,
      },
    ]
    const top = selectTopGlobalChefs(chefs, {
      serviceType: 'repas_domicile',
      budgetMax: 80,
      guestsCount: 6,
      latitude: 48.87,
      longitude: 2.33,
      radiusKm: 100,
    })
    // Both under budget: near-ok closer than far-cheap → near-ok first among under-budget
    // budget score: near-ok 80-55=25, far-cheap 80-40=40 → near-ok better (lower)
    assert.equal(top[0].id, 'near-ok')
    assert.equal(top[1].id, 'far-cheap')
  })

  it('marks global notes', () => {
    const n = withGlobalMarker('hello')
    assert.equal(isGlobalBookingNotes(n), true)
  })

  it('stores and reads locale marker for emails', () => {
    const marked = withLocaleMarker('hello', 'en')
    assert.equal(getLocaleFromBookingNotes(marked), 'en')
    assert.equal(stripGlobalMarker(marked), 'hello')
    assert.equal(getLocaleFromBookingNotes(null), 'fr')
  })

  it('scores guests fit', () => {
    assert.equal(guestsRankScore(6, 2, 12), 0)
    assert.ok(guestsRankScore(1, 4, 10) > 0)
  })
})

describe('estimateBookingAmount', () => {
  it('multiplies the per-person budget by guests for a home meal', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'repas_domicile',
      budget: 70,
      guestsCount: 10,
    })
    assert.equal(estimate.unitPrice, 70)
    assert.equal(estimate.estimatedTotal, 700)
  })

  it('multiplies the per-person budget by guests for a cooking class', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'cours_cuisine',
      budget: 60,
      guestsCount: 8,
    })
    assert.equal(estimate.estimatedTotal, 480)
  })

  it('prefers the menu price over the client budget', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'repas_domicile',
      budget: 70,
      guestsCount: 4,
      menuPricePerPerson: 85,
    })
    assert.equal(estimate.unitPrice, 85)
    assert.equal(estimate.estimatedTotal, 340)
  })

  it('keeps a custom price as a final total', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'repas_domicile',
      budget: 70,
      guestsCount: 10,
      totalPrice: 900,
      isPriceCustom: true,
    })
    assert.equal(estimate.estimatedTotal, 900)
  })

  it('multiplies the daily rate for a private chef', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'mise_en_demeure',
      budget: 250,
      totalPrice: 250,
      daysCount: 3,
      guestsCount: 6,
    })
    assert.equal(estimate.unitPrice, 250)
    assert.equal(estimate.estimatedTotal, 750)
  })
})

describe('global booking chef email', () => {
  it('shows the per-person budget and the multiplied total', () => {
    const estimate = estimateBookingAmount({
      serviceType: 'repas_domicile',
      budget: 70,
      guestsCount: 10,
    })
    const html = emailTemplates.bookingReplacementRequestToChef(
      'Nora',
      {
        firstName: 'Nora',
        lastName: 'Tabet',
        serviceType: 'repas_domicile',
        serviceTypeLabel: 'Repas à domicile',
        guestsCount: 10,
        childrenCount: 0,
        city: 'Marseille',
        postalCode: '13880',
        budgetPerPerson: estimate.unitPrice,
        estimatedTotalPrice: estimate.estimatedTotal,
        bookingDate: '31 décembre 2026',
        notes: 'Reprise admin depuis 453ba69e',
      },
      'https://example.com/accept',
      'https://example.com/refuse',
      'https://example.com',
      { omitCountdown: true, omitRaceParagraphs: true }
    )
    assert.match(html, /Budget par personne :<\/strong> 70\.00 €/)
    assert.match(html, /Budget total estimé :<\/strong> 700\.00 €/)
    assert.match(html, /Prix par personne :<\/strong> 70\.00 €/)
    assert.match(html, /Prix total de la prestation :<\/strong> 700\.00 €/)
    assert.doesNotMatch(html, /non communiqué/)
    assert.doesNotMatch(html, /Reprise admin depuis/)
  })
})

describe('calculateBookingTotal global meal', () => {
  it('uses budget × guests when the meal has no menu yet', () => {
    assert.equal(
      calculateBookingTotal('repas_domicile', {
        menuPrice: 0,
        budget: 70,
        guestsCount: 10,
      }),
      700
    )
  })
})
