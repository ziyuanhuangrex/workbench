import { appConfig } from '../config/appConfig.js'
import { apiFavoriteRepository } from '../repositories/api/apiFavoriteRepository.js'
import { localFavoriteRepository } from '../repositories/local/localFavoriteRepository.js'

export function createFavoriteService({ config = appConfig, apiRepository = apiFavoriteRepository, localRepository = localFavoriteRepository } = {}) {
  const repository = () => config.dataSource === 'api' ? apiRepository : localRepository
  return {
    async list() { return (await repository().list()).items ?? [] },
    status(id) { return repository().status(id) },
    create(id) { return repository().create(id) },
    remove(favorite) { return repository().remove(favorite) },
  }
}

export const favoriteService = createFavoriteService()
