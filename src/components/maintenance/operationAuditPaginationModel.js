export function createOperationAuditLoadingState(page, pageSize = 20) {
  return {
    loading: true,
    error: '',
    items: [],
    pagination: { page, pageSize, total: 0, totalPages: 0 },
  }
}

export function canGoToPreviousAuditPage({ page, loading }) {
  return !loading && page > 1
}

export function canGoToNextAuditPage({ page, totalPages, itemCount, loading }) {
  return !loading && itemCount > 0 && page < totalPages
}

export function getOperationAuditPaginationLabel(page, totalPages) {
  return `第 ${page} 页 / 共 ${totalPages || 0} 页`
}
