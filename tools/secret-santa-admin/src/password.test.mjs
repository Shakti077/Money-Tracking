import assert from 'node:assert/strict'
import test from 'node:test'
import { promptNewPassword, validatePassword } from './password-prompt.mjs'

test('requires a terminal so passwords cannot be passed through echoed input', async () => {
  await assert.rejects(promptNewPassword('employee-1'), /interactive terminal/)
})

test('accepts a matching password within Firebase password limits', () => {
  assert.equal(validatePassword('secret-123', 'secret-123'), 'secret-123')
})

test('rejects short and mismatched passwords', () => {
  assert.throws(() => validatePassword('short', 'short'), /between 8 and 4096/)
  assert.throws(() => validatePassword('secret-123', 'different'), /do not match/)
})
