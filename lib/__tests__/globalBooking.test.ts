import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  budgetRankScore,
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
