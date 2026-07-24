import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canGoToNextAuditPage,
  canGoToPreviousAuditPage,
  createOperationAuditLoadingState,
  getOperationAuditPaginationLabel,
} from './operationAuditPaginationModel.js'

test('loading a new page clears stale rows and keeps complete pagination metadata', () => {
  assert.deepEqual(createOperationAuditLoadingState(2), {
    loading: true, error: '', items: [], pagination: { page: 2, pageSize: 20, total: 0, totalPages: 0 },
  })
})

test('pagination controls respect first, last, loading, and empty states', () => {
  assert.equal(canGoToPreviousAuditPage({ page: 1, loading: false }), false)
  assert.equal(canGoToPreviousAuditPage({ page: 2, loading: false }), true)
  assert.equal(canGoToPreviousAuditPage({ page: 2, loading: true }), false)
  assert.equal(canGoToNextAuditPage({ page: 1, totalPages: 2, itemCount: 20, loading: false }), true)
  assert.equal(canGoToNextAuditPage({ page: 2, totalPages: 2, itemCount: 1, loading: false }), false)
  assert.equal(canGoToNextAuditPage({ page: 1, totalPages: 2, itemCount: 0, loading: false }), false)
  assert.equal(getOperationAuditPaginationLabel(2, 5), '第 2 页 / 共 5 页')
  assert.equal(getOperationAuditPaginationLabel(1, 0), '第 1 页 / 共 0 页')
})
