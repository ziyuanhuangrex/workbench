import assert from 'node:assert/strict'
import test from 'node:test'
import { getExpiredSessionViewState } from './sessionScopedState.js'

test('session expiry removes protected view and previous-user data', () => {
  const state = getExpiredSessionViewState()

  assert.equal(state.activePage, 'workbench')
  assert.deepEqual(state.favorites, [])
  assert.deepEqual(state.recentUsage, [])
  assert.deepEqual(state.favoritePendingIds, [])
  assert.deepEqual(state.managedPackages, [])
  assert.equal(state.focusedPackageId, null)
  assert.deepEqual(state.searchState.items, [])
  assert.equal(state.searchState.status, 'unauthorized')
})
