/**
 * ------------------------------------------------------------------
 * File Name   : authStatus.js
 * Module      : 认证适配层
 * Description : 定义前端认证状态常量。
 * Responsibilities :
 *   - 统一 idle、loading、authenticated、unauthorized、forbidden、error 状态。
 *   - 供 React Context 与纯函数测试共同使用。
 *
 * Dependencies :
 *   - None
 *
 * Future :
 *   - 未来可补充 SSO 回调、会话过期等状态。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const AUTH_STATUS = {
  IDLE: 'idle',
  LOADING: 'loading',
  AUTHENTICATED: 'authenticated',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  ERROR: 'error',
}
