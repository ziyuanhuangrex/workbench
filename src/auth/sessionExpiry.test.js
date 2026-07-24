import assert from 'node:assert/strict'
import test from 'node:test'
import { createSessionExpiryChannel } from './sessionExpiry.js'

test('deduplicates concurrent 401 notifications until authentication is reset', () => {
  const channel = createSessionExpiryChannel()
  let calls = 0
  channel.subscribe(() => { calls += 1 })

  assert.equal(channel.notify(), true)
  assert.equal(channel.notify(), false)
  assert.equal(calls, 1)

  channel.reset()
  assert.equal(channel.notify(), true)
  assert.equal(calls, 2)
})

test('unsubscribe prevents later session-expiry handling', () => {
  const channel = createSessionExpiryChannel()
  let calls = 0
  const unsubscribe = channel.subscribe(() => { calls += 1 })
  unsubscribe()

  channel.notify()
  assert.equal(calls, 0)
})
