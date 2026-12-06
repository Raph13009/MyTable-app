/**
 * Run: npx --yes tsx --test lib/__tests__/chefPublicUrl.test.ts
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildChefMapProfilePath, buildChefMapProfileUrl } from '../chefPublicUrl'

describe('chefPublicUrl', () => {
  it('builds explore deep links with stable slug', () => {
    assert.equal(buildChefMapProfilePath('alessio'), '/explore?chef=alessio')
    assert.equal(buildChefMapProfilePath('alessio', 'en'), '/explore?chef=alessio&lang=en')
    assert.equal(buildChefMapProfilePath('alessio', 'fr'), '/explore?chef=alessio&lang=fr')
  })

  it('builds absolute URLs from an origin override', () => {
    assert.equal(
      buildChefMapProfileUrl('alessio', { origin: 'https://app.guidemytable.fr/', lang: 'fr' }),
      'https://app.guidemytable.fr/explore?chef=alessio&lang=fr'
    )
  })
})
