import { createRequestClient } from '../../services/apiClient.js'

export function createApiOperationAuditRepository({ client = createRequestClient() } = {}) {
  function createQuery(params, defaults = {}) {
    const query = new URLSearchParams(defaults)
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
    })
    return query
  }

  return {
    list(params = {}) {
      const query = createQuery(params, { page: '1', pageSize: '20' })
      return client.get(`/operation-audits?${query}`)
    },
    exportCsv(params = {}) {
      const query = createQuery(params)
      const suffix = query.size ? `?${query}` : ''
      return client.download(`/operation-audits/export${suffix}`, { accept: 'text/csv' })
    },
  }
}

export const apiOperationAuditRepository = createApiOperationAuditRepository()
