import { localStorageClient } from '../../storage/localStorageClient.js'
import { STORAGE_KEYS } from '../../storage/storageKeys.js'

function read() {
  const value = localStorageClient.getJson(STORAGE_KEYS.FAVORITES, [])
  return Array.isArray(value) ? value : []
}

export const localFavoriteRepository = {
  async list() { return { items: read(), page: 1, pageSize: 100, total: read().length, totalPages: 1 } },
  async status(knowledgePackageId) {
    const favorite = read().find((item) => item.knowledgePackageId === knowledgePackageId) ?? null
    return { isFavorited: Boolean(favorite), favorite }
  },
  async create(knowledgePackageId) {
    const existing = read().find((item) => item.knowledgePackageId === knowledgePackageId)
    if (existing) return existing
    const favorite = { id: `local-favorite:${knowledgePackageId}`, knowledgePackageId, version: 1 }
    localStorageClient.setJson(STORAGE_KEYS.FAVORITES, [favorite, ...read()])
    return favorite
  },
  async remove(favorite) {
    localStorageClient.setJson(STORAGE_KEYS.FAVORITES, read().filter((item) => item.id !== favorite.id))
  },
}
