/**
 * Run: npx --yes tsx --test lib/__tests__/annexCarouselAffordance.test.ts
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { annexCarouselAffordance } from '../annexCarousel'

describe('annexCarouselAffordance', () => {
  it('hides both arrows on desktop', () => {
    assert.deepEqual(annexCarouselAffordance(40, 900, 360, true), {
      canPrev: false,
      canNext: false,
    })
  })

  it('hides both arrows when everything fits', () => {
    assert.deepEqual(annexCarouselAffordance(0, 360, 360, false), {
      canPrev: false,
      canNext: false,
    })
  })

  it('shows only next at the start', () => {
    assert.deepEqual(annexCarouselAffordance(0, 900, 360, false), {
      canPrev: false,
      canNext: true,
    })
  })

  it('shows only prev at the end', () => {
    assert.deepEqual(annexCarouselAffordance(540, 900, 360, false), {
      canPrev: true,
      canNext: false,
    })
  })

  it('shows both in the middle', () => {
    assert.deepEqual(annexCarouselAffordance(200, 900, 360, false), {
      canPrev: true,
      canNext: true,
    })
  })
})
