import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildBookHrefWithEventBrief,
  isExploreEventBriefComplete,
  normalizeExploreEventBrief,
  readExploreEventBriefFromSearchParams,
} from '../exploreEventBrief'

describe('exploreEventBrief', () => {
  it('normalizes a valid brief', () => {
    const brief = normalizeExploreEventBrief({
      date: '2026-12-20',
      city: 'Lyon',
      guests: '4',
    })
    assert.ok(brief)
    assert.equal(brief?.city, 'Lyon')
    assert.equal(brief?.guests, 4)
  })

  it('rejects incomplete briefs', () => {
    assert.equal(normalizeExploreEventBrief({ date: '', city: 'Lyon', guests: 2 }), null)
    assert.equal(isExploreEventBriefComplete({ date: '2026-12-20', city: '', guests: 2 }), false)
  })

  it('reads from search params and builds book href', () => {
    const params = new URLSearchParams('date=2026-12-20&city=Paris&guests=3')
    const brief = readExploreEventBriefFromSearchParams(params)
    assert.ok(brief)
    assert.equal(
      buildBookHrefWithEventBrief('tomas', brief),
      '/book/tomas?date=2026-12-20&city=Paris&guests=3'
    )
    assert.equal(buildBookHrefWithEventBrief('tomas', null), '/book/tomas')
  })
})
