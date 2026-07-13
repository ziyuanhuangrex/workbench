/**
 * ------------------------------------------------------------------
 * File Name   : productRepository.js
 * Module      : Repository Interface
 * Description : 定义产品仓储接口约定。
 * Responsibilities :
 *   - 约定产品读取、新增、更新和删除方法。
 *   - 约定产品分组读取能力。
 *   - 为未来内网产品主数据 API 预留一致接口。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可支持产品权限、负责人和状态审批流。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export class ProductRepository {
  getAll() { throw new Error('Not implemented') }
  getById() { throw new Error('Not implemented') }
  getGroups() { throw new Error('Not implemented') }
  create() { throw new Error('Not implemented') }
  update() { throw new Error('Not implemented') }
  delete() { throw new Error('Not implemented') }
}
