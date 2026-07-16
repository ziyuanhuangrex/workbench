/**
 * ------------------------------------------------------------------
 * File Name   : DevelopmentIdentitySwitcher.jsx
 * Module      : UI Component
 * Description : 提供开发环境虚拟用户切换入口。
 * Responsibilities :
 *   - 展示当前开发身份。
 *   - 仅允许从白名单开发用户中选择。
 *   - 触发 AuthProvider 重新获取 CurrentUser。
 *
 * Dependencies :
 *   - useAuth
 *   - developmentIdentityProvider
 *   - authConfig
 *
 * Future :
 *   - 真实 SSO 接入后该组件可在生产环境移除。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { authConfig } from '../../auth/authConfig.js'
import { DEVELOPMENT_USERNAMES } from '../../auth/developmentIdentityProvider.js'
import { useAuth } from '../../auth/useAuth.js'

export default function DevelopmentIdentitySwitcher() {
  const { developmentUsername, switchDevelopmentUser, status } = useAuth()

  if (!authConfig.canShowDevelopmentSwitcher) return null

  return (
    <label className="devIdentitySwitcher">
      <span>开发身份</span>
      <select
        value={developmentUsername}
        onChange={(event) => {
          void switchDevelopmentUser(event.target.value)
        }}
        aria-label="选择开发身份"
      >
        {DEVELOPMENT_USERNAMES.map((username) => (
          <option key={username} value={username}>
            {username}
          </option>
        ))}
      </select>
      <small>{status}</small>
    </label>
  )
}
