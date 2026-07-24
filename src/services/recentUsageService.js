import { appConfig } from '../config/appConfig.js'
import { apiRecentUsageRepository } from '../repositories/api/apiRecentUsageRepository.js'
import { localRecentUsageRepository } from '../repositories/local/localRecentUsageRepository.js'
import { createRecentPackageItem } from '../utils/recentUsageUtils.js'

export function createRecentUsageService({ config = appConfig, apiRepository = apiRecentUsageRepository, localRepository = localRecentUsageRepository } = {}) {
  const apiMode = config.dataSource === 'api'
  const repository = () => apiMode ? apiRepository : localRepository
  return {
    async list() {
      const result = await repository().list()
      return apiMode ? (result.items ?? []).map((item) => ({ ...createRecentPackageItem(item.knowledgePackage), usedAt: item.lastUsedAt })) : result.items ?? []
    },
    record(packageItem) { return repository().record(apiMode ? packageItem.id : packageItem) },
    clear() { return repository().clear() },
  }
}

export const recentUsageService = createRecentUsageService()
