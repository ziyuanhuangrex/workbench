import { addRecentUsage, clearRecentUsage, getRecentUsage } from '../../utils/recentUsage.js'
import { createRecentPackageItem } from '../../utils/recentUsageUtils.js'

export const localRecentUsageRepository = {
  async list() { return { items: getRecentUsage() } },
  async record(packageItem) { return addRecentUsage(createRecentPackageItem(packageItem))[0] },
  async clear() { clearRecentUsage(); return { deletedCount: 0 } },
}
