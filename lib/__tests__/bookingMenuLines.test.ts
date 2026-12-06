import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  deriveLegacyMenuLines,
  normalizeMenuLines,
  resolveBookingMenuLines,
  sumExtrasTotal,
  sumMenuLinesTotal,
} from '../bookingMenuLines'
import { calculateBookingTotal } from '../bookingCalculations'

describe('bookingMenuLines', () => {
  it('rejects invalid quantities', () => {
    assert.deepEqual(
      normalizeMenuLines([{ name: 'A', unit_price: 10, quantity: 0 }]),
      []
    )
  })

  it('derives legacy single line from guests × menu', () => {
    const lines = deriveLegacyMenuLines({
      menuId: 'm1',
      menuName: 'Signature',
      menuPrice: 40,
      guestsCount: 4,
    })
    assert.equal(lines.length, 1)
    assert.equal(lines[0].quantity, 4)
    assert.equal(sumMenuLinesTotal(lines), 160)
  })

  it('prefers stored menu_lines over legacy', () => {
    const lines = resolveBookingMenuLines({
      menuLines: [
        { name: 'Adulte', unit_price: 45, quantity: 3, menu_id: 'a' },
        { name: 'Enfant', unit_price: 25, quantity: 2, menu_id: 'b' },
      ],
      menuPrice: 45,
      guestsCount: 99,
    })
    assert.equal(lines.length, 2)
    assert.equal(sumMenuLinesTotal(lines), 45 * 3 + 25 * 2)
  })

  it('extras quantity defaults to 1', () => {
    assert.equal(sumExtrasTotal([{ name: 'Vin', price: 20 }]), 20)
    assert.equal(sumExtrasTotal([{ name: 'Vin', price: 20, quantity: 3 }]), 60)
  })

  it('preserves and enriches menu description', () => {
    const stored = normalizeMenuLines([
      { name: 'Signature', unit_price: 40, quantity: 2, description: 'Entrée + plat + dessert' },
    ])
    assert.equal(stored[0].description, 'Entrée + plat + dessert')

    const enriched = resolveBookingMenuLines({
      menuLines: [{ name: 'Signature', unit_price: 40, quantity: 2, menu_id: 'm1' }],
      menuId: 'm1',
      menuName: 'Signature',
      menuDescription: 'Entrée + plat + dessert',
      guestsCount: 2,
    })
    assert.equal(enriched[0].description, 'Entrée + plat + dessert')
  })

  it('calculateBookingTotal uses menu lines for repas', () => {
    const total = calculateBookingTotal('repas_domicile', {
      menuPrice: 45,
      guestsCount: 10,
      menuLines: [
        { name: 'A', unit_price: 45, quantity: 2, menu_id: null },
        { name: 'E', unit_price: 20, quantity: 1, menu_id: null },
      ],
      extras: [{ name: 'X', price: 10, quantity: 2 }],
    })
    assert.equal(total, 45 * 2 + 20 + 20)
  })
})
