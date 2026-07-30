import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSearchNavigationIntent,
  shouldNavigateToSearchResults,
} from './searchResultNavigation.js'

test('creates navigation intent only for an explicit non-empty keyword without structured filters', () => {
  assert.deepEqual(
    createSearchNavigationIntent({ keyword: '  截图  ', hasStructuredFilters: false, token: 3 }),
    { keyword: '截图', token: 3 },
  )
  assert.equal(createSearchNavigationIntent({ keyword: '', hasStructuredFilters: false, token: 4 }), null)
  assert.equal(createSearchNavigationIntent({ keyword: '截图', hasStructuredFilters: true, token: 5 }), null)
})

test('navigates for the latest successful or empty first-page result only', () => {
  const base = {
    intent: { keyword: '截图', token: 1 },
    keyword: '截图',
    requestSeq: 8,
    latestRequestSeq: 8,
    page: 1,
  }

  assert.equal(shouldNavigateToSearchResults({ ...base, status: 'success' }), true)
  assert.equal(shouldNavigateToSearchResults({ ...base, status: 'empty' }), true)
  assert.equal(shouldNavigateToSearchResults({ ...base, status: 'error' }), false)
  assert.equal(shouldNavigateToSearchResults({ ...base, requestSeq: 7, status: 'success' }), false)
  assert.equal(shouldNavigateToSearchResults({ ...base, keyword: '新查询', status: 'success' }), false)
  assert.equal(shouldNavigateToSearchResults({ ...base, page: 2, status: 'success' }), false)
})
