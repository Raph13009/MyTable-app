import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  formatChefNameWithPrefix,
  formatGuestsRange,
  formatPrice,
  formatPricePerPerson,
} from '../../components/explore/formatChef.ts'
import { estimateBubbleSize, groupByPixelProximity } from '../../components/explore/exploreMapSpiderfy.ts'

describe('formatChef', () => {
  it('formats chef first name with prefix', () => {
    assert.equal(formatChefNameWithPrefix('Marie Curie'), 'Chef Marie')
    assert.equal(formatChefNameWithPrefix(''), 'Chef')
  })
  it('formats price and guests', () => {
    assert.equal(formatPrice(89.6), '90€')
    assert.equal(formatPrice(null), 'Prix sur demande')
    assert.match(formatGuestsRange(2, 8, 'fr'), /De 2 à 8/)
    assert.equal(formatPricePerPerson(75, 'en'), '75€ / guest')
  })
})

describe('exploreMapSpiderfy', () => {
  it('estimates bubble size within bounds', () => {
    const small = estimateBubbleSize('Chef A')
    const large = estimateBubbleSize('Chef VeryLongNameHere')
    assert.ok(small.w <= large.w)
  })
  it('groups nearby pixels', () => {
    const groups = groupByPixelProximity(
      [{ screenX: 0, screenY: 0 }, { screenX: 5, screenY: 0 }, { screenX: 200, screenY: 200 }],
      28
    )
    assert.equal(groups.length, 2)
  })
})
