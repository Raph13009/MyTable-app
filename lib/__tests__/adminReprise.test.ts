/**
 * Run: npx --yes tsx --test lib/__tests__/adminReprise.test.ts
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  appendReassignedMarker,
  isAlreadyReassignedNotes,
  isOpenForAdminReprise,
  isReassignCloneNotes,
} from '../adminReprise'
import {
  MANUAL_REASSIGN_MAX_ACCEPTED,
  MANUAL_REASSIGN_MAX_CHEFS,
} from '../manualReassign'

describe('adminReprise', () => {
  it('allows both manually reassigned chefs to accept', () => {
    assert.equal(MANUAL_REASSIGN_MAX_CHEFS, 2)
    assert.equal(MANUAL_REASSIGN_MAX_ACCEPTED, 2)
  })

  it('detects clone vs reassigned markers', () => {
    assert.equal(isReassignCloneNotes('hello\n[[mt:reassign]]'), true)
    assert.equal(isAlreadyReassignedNotes('x\n[[mt:reassigned:abc]]'), true)
    assert.equal(isAlreadyReassignedNotes('[[mt:reassign]]'), false)
  })

  it('only open expired/refused sources count', () => {
    assert.equal(isOpenForAdminReprise('expired', null), true)
    assert.equal(isOpenForAdminReprise('refused', ''), true)
    assert.equal(isOpenForAdminReprise('pending', null), false)
    assert.equal(isOpenForAdminReprise('expired', '[[mt:reassign]]'), false)
    assert.equal(isOpenForAdminReprise('expired', '[[mt:reassigned:g1]]'), false)
  })

  it('appends reassigned marker once', () => {
    assert.equal(appendReassignedMarker(null, 'reset'), '[[mt:reassigned:reset]]')
    assert.equal(
      appendReassignedMarker('note', 'reset'),
      'note\n[[mt:reassigned:reset]]'
    )
    assert.equal(
      appendReassignedMarker('[[mt:reassigned:old]]', 'reset'),
      '[[mt:reassigned:old]]'
    )
  })
})
