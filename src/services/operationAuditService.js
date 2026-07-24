import { appConfig } from '../config/appConfig.js'
import { apiOperationAuditRepository } from '../repositories/api/apiOperationAuditRepository.js'

export function createOperationAuditService({ config = appConfig, repository = apiOperationAuditRepository } = {}) {
  return {
    isSupported() { return config.dataSource === 'api' },
    list(params) {
      if (config.dataSource !== 'api') throw new Error('本地模式不提供服务器操作审计')
      return repository.list(params)
    },
    exportCsv(params) {
      if (config.dataSource !== 'api') throw new Error('本地模式不提供服务器操作审计')
      return repository.exportCsv(params)
    },
  }
}

export const operationAuditService = createOperationAuditService()
