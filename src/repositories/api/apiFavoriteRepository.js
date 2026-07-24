import { createRequestClient } from '../../services/apiClient.js'

export function createApiFavoriteRepository({ client = createRequestClient() } = {}) {
  return {
    list(params = {}) {
      return client.get(`/favorites?${new URLSearchParams({ page: '1', pageSize: '100', ...params })}`)
    },
    status(knowledgePackageId) {
      return client.get(`/favorites/status?${new URLSearchParams({ knowledgePackageId })}`)
    },
    create(knowledgePackageId) {
      return client.post('/favorites', { knowledgePackageId })
    },
    remove(favorite) {
      return client.delete(`/favorites/${favorite.id}?${new URLSearchParams({ version: favorite.version })}`)
    },
  }
}

export const apiFavoriteRepository = createApiFavoriteRepository()
