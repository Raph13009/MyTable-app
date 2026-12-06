/**
 * Run: npx --yes tsx --test lib/__tests__/i18nLocaleResolution.test.ts
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getLocaleFromUrl, isLocale, parseEmbedSearchLocale } from '../i18n'

describe('i18n locale helpers', () => {
  it('accepts only fr/en', () => {
    assert.equal(isLocale('fr'), true)
    assert.equal(isLocale('en'), true)
    assert.equal(isLocale('de'), false)
  })

  it('reads lang from a search string', () => {
    assert.equal(getLocaleFromUrl('?lang=en'), 'en')
    assert.equal(getLocaleFromUrl('chef=anastasia&lang=fr'), 'fr')
    assert.equal(getLocaleFromUrl('?lang=de'), null)
    assert.equal(getLocaleFromUrl(''), null)
  })

  it('parses embed/WordPress lang tags', () => {
    assert.equal(parseEmbedSearchLocale('en-US'), 'en')
    assert.equal(parseEmbedSearchLocale('fr_FR'), 'fr')
    assert.equal(parseEmbedSearchLocale('es'), 'fr')
  })
})
