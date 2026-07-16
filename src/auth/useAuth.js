/**
 * ------------------------------------------------------------------
 * File Name   : useAuth.js
 * Module      : 认证适配层
 * Description : 导出认证状态 Hook，保持调用入口稳定。
 * Responsibilities :
 *   - 为组件提供 useAuth 入口。
 *   - 隔离 AuthContext 文件结构。
 *
 * Dependencies :
 *   - AuthContext
 *
 * Future :
 *   - 未来可在此加入更细粒度的认证选择器。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export { useAuth } from './AuthContext.jsx'
