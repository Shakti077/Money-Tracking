import assert from 'node:assert/strict'
import test from 'node:test'
import { createDerangement } from './assignments.mjs'

test('creates a derangement for two participants', () => {
  const ids = ['a', 'b']
  const recipients = createDerangement(ids)
  assert.notDeepEqual(recipients, ids)
  assert.deepEqual([...recipients].sort(), [...ids].sort())
})

test('creates a one-to-one derangement for a larger group', () => {
  const ids = Array.from({ length: 15 }, (_, index) => `employee-${index}`)
  const recipients = createDerangement(ids)
  assert.equal(recipients.length, ids.length)
  assert.equal(new Set(recipients).size, ids.length)
  assert.ok(recipients.every((recipient, index) => recipient !== ids[index]))
  assert.deepEqual([...recipients].sort(), [...ids].sort())
})

test('rejects groups that cannot form a derangement', () => {
  assert.throws(() => createDerangement([]), /At least two/)
  assert.throws(() => createDerangement(['only-one']), /At least two/)
  assert.throws(() => createDerangement(['same', 'same']), /unique/)
})
