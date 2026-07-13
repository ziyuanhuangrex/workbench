/**
 * ------------------------------------------------------------------
 * File Name   : apiProductRepository.js
 * Module      : Repository Layer
 * Description : 预留内网 API 产品仓储实现。
 * Responsibilities :
 *   - 提供产品仓储一致方法签名。
 *   - 在未配置 API 时返回明确错误。
 *   - 避免当前版本写死内网地址或 Token。
 *
 * Dependencies :
 *   - repositoryError
 *
 * Future :
 *   - 未来可接入公司产品主数据接口。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { REPOSITORY_ERROR_CODES, repositoryFailure } from '../../errors/repositoryError.js'

function notConfigured() {
  return repositoryFailure(REPOSITORY_ERROR_CODES.API_NOT_CONFIGURED, 'API repository is not configured')
}

export const apiProductRepository = {
  getAll() { return [] },
  getById() { return null },
  getGroups() { return [] },
  create() { return notConfigured() },
  update() { return notConfigured() },
  delete() { return notConfigured() },
}
