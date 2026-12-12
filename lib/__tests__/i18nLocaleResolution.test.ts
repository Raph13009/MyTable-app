/**
 * Run: npx --yes tsx --test lib/__tests__/i18nLocaleResolution.test.ts
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  getLocaleFromPageUrl,
  getLocaleFromUrl,
  isLocale,
  parseEmbedSearchLocale,
  resolveIncomingLocale,
} from '../i18n'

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

  it('reads the language from a WordPress page URL', () => {
    assert.equal(getLocaleFromPageUrl('https://guidemytable.fr/en/chef-camille-dorsemans/'), 'en')
    assert.equal(getLocaleFromPageUrl('https://www.guidemytable.fr/en/'), 'en')
    assert.equal(getLocaleFromPageUrl('https://guidemytable.fr/chef-camille-dorsemans/'), 'fr')
    assert.equal(getLocaleFromPageUrl('https://guidemytable.fr/'), null)
    assert.equal(getLocaleFromPageUrl('https://guidemytable.fr/english-chef/'), 'fr')
    assert.equal(getLocaleFromPageUrl('https://evil.example/en/chef'), null)
  })

  it('prefers ?lang=, then the WordPress path, then the WP cookie', () => {
    assert.equal(
      resolveIncomingLocale({
        langParam: 'fr',
        referer: 'https://guidemytable.fr/en/chef-camille-dorsemans/',
      }),
      'fr'
    )
    assert.equal(
      resolveIncomingLocale({
        referer: 'https://guidemytable.fr/en/private-chef-paris/',
      }),
      'en'
    )
    assert.equal(
      resolveIncomingLocale({
        referer: 'https://guidemytable.fr/',
        wpLangCookie: 'en',
      }),
      'en'
    )
    assert.equal(
      resolveIncomingLocale({
        referer: 'https://www.google.com/',
        wpLangCookie: 'en',
        appLocaleCookie: 'fr',
      }),
      'fr'
    )
    assert.equal(resolveIncomingLocale({ referer: 'https://guidemytable.fr/' }), null)
  })

  it('parses embed/WordPress lang tags', () => {
    assert.equal(parseEmbedSearchLocale('en-US'), 'en')
    assert.equal(parseEmbedSearchLocale('fr_FR'), 'fr')
    assert.equal(parseEmbedSearchLocale('es'), 'fr')
  })
})
