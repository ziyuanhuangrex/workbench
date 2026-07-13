/**
 * ------------------------------------------------------------------
 * File Name   : appConfig.js
 * Module      : 配置层
 * Description : 统一读取并导出 Vite 环境变量配置。
 * Responsibilities :
 *   - 集中封装 import.meta.env。
 *   - 为页面、组件和服务提供统一环境开关。
 *   - 支持本地、测试、Vercel、内网和生产环境切换。
 *
 * Dependencies :
 *   - Vite import.meta.env
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

function readBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback
  return String(value).toLowerCase() === 'true'
}

function readString(value, fallback = '') {
  return String(value ?? fallback).trim() || fallback
}

const env = readString(import.meta.env.VITE_APP_ENV, import.meta.env.MODE || 'development')

export const appConfig = {
  appName: readString(import.meta.env.VITE_APP_NAME, 'Manufacturing Knowledge Workbench'),
  env,
  dataSource: readString(import.meta.env.VITE_DATA_SOURCE, 'local'),
  apiBaseUrl: readString(import.meta.env.VITE_API_BASE_URL, '/api'),
  enableDemoData: readBoolean(import.meta.env.VITE_ENABLE_DEMO_DATA, env !== 'production'),
  enableMockApi: readBoolean(import.meta.env.VITE_ENABLE_MOCK_API, env !== 'production'),
  enableUpload: readBoolean(import.meta.env.VITE_ENABLE_UPLOAD, true),
  enableAiAssistant: readBoolean(import.meta.env.VITE_ENABLE_AI_ASSISTANT, true),
  enableDevTools: readBoolean(import.meta.env.VITE_ENABLE_DEV_TOOLS, env !== 'production'),
  enableResetButton: readBoolean(import.meta.env.VITE_ENABLE_RESET_BUTTON, env !== 'production'),
}
