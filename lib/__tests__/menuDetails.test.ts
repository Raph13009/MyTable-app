/**
 * Run: npx --yes tsx --test lib/__tests__/menuDetails.test.ts
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  MAX_MENUS_PER_CHEF,
  normalizeChefMenusPayload,
  normalizeMenuDetails,
  resolveLocalizedText,
} from '../menuDetails'

describe('normalizeMenuDetails', () => {
  it('keeps filled categories, drops empty ones, and defaults selection to included', () => {
    const result = normalizeMenuDetails([
      { key: 'entree', selection: 'choice', items: [{ name_fr: 'Tartare', name_en: 'Tartare' }] },
      { key: 'plat', selection: 'included', items: [] },
      { key: 'dessert', items: [{ name_fr: 'Tarte', name_en: '' }] },
      { key: 'unknown', items: [{ name_fr: 'X', name_en: 'X' }] },
    ])
    assert.equal(result.length, 2)
    assert.equal(result[0].key, 'entree')
    assert.equal(result[0].selection, 'choice')
    assert.equal(result[1].key, 'dessert')
    assert.equal(result[1].selection, 'included')
  })

  it('returns empty array for null/invalid payloads', () => {
    assert.deepEqual(normalizeMenuDetails(null), [])
    assert.deepEqual(normalizeMenuDetails({}), [])
  })
})

describe('normalizeChefMenusPayload', () => {
  it('caps menus and preserves bilingual + details fields', () => {
    const menus = Array.from({ length: 6 }, (_, i) => ({
      name: `Menu ${i + 1}`,
      name_en: `Menu EN ${i + 1}`,
      description: 'Format',
      description_en: 'Format EN',
      price: 80 + i,
      details: [
        {
          key: 'entree',
          selection: 'included',
          items: [{ name_fr: 'Soupe', name_en: 'Soup' }],
        },
      ],
    }))
    const result = normalizeChefMenusPayload(menus)
    assert.equal(result.length, MAX_MENUS_PER_CHEF)
    assert.equal(result[0].name_en, 'Menu EN 1')
    assert.equal(result[0].details?.[0].items[0].name_en, 'Soup')
  })
})

describe('resolveLocalizedText', () => {
  it('falls back across locales', () => {
    assert.equal(resolveLocalizedText('Bonjour', 'Hello', 'en'), 'Hello')
    assert.equal(resolveLocalizedText('Bonjour', '', 'en'), 'Bonjour')
    assert.equal(resolveLocalizedText('', 'Hello', 'fr'), 'Hello')
    assert.equal(resolveLocalizedText('', '', 'fr'), null)
  })
})
