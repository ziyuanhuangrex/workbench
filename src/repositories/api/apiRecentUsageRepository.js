import { createRequestClient } from '../../services/apiClient.js'

export function createApiRecentUsageRepository({ client = createRequestClient() } = {}) {
  return {
    list(params = {}) { return client.get(`/recent-usages?${new URLSearchParams({ page: '1', pageSize: '50', ...params })}`) },
    record(knowledgePackageId) { return client.post('/recent-usages', { knowledgePackageId }) },
    clear() { return client.delete('/recent-usages') },
  }
}

export const apiRecentUsageRepository = createApiRecentUsageRepository()
