/**
 * ------------------------------------------------------------------
 * File Name   : appConfig.js
 * Module      : 配置层
 * Description : 统一读取并导出 Vite 环境变量配置。
 * Responsibilities :
 *   - 集中封装 import.meta.env。
 *   - 为页面、组件和服务提供统一环境开关。
 *   - 支持本地、测试、内网和生产等多平台环境切换。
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

function readNumber(value, fallback = 0) {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : fallback
}

function readList(value, fallback = []) {
  if (value === undefined || value === null || value === '') return fallback
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const env = readString(import.meta.env.VITE_APP_ENV, import.meta.env.MODE || 'development')

export const appConfig = {
  appName: readString(import.meta.env.VITE_APP_NAME, 'Manufacturing Knowledge Workbench'),
  env,
  dataSource: readString(import.meta.env.VITE_DATA_SOURCE, 'local'),
  apiBaseUrl: readString(import.meta.env.VITE_API_BASE_URL, '/api/v1'),
  enableDemoData: readBoolean(import.meta.env.VITE_ENABLE_DEMO_DATA, env !== 'production'),
  enableMockApi: readBoolean(import.meta.env.VITE_ENABLE_MOCK_API, env !== 'production'),
  enableUpload: readBoolean(import.meta.env.VITE_ENABLE_UPLOAD, true),
  enableAiAssistant: readBoolean(import.meta.env.VITE_ENABLE_AI_ASSISTANT, true),
  enableDevTools: readBoolean(import.meta.env.VITE_ENABLE_DEV_TOOLS, env !== 'production'),
  enableResetButton: readBoolean(import.meta.env.VITE_ENABLE_RESET_BUTTON, env !== 'production'),
  fileUploadMode: readString(import.meta.env.VITE_FILE_UPLOAD_MODE, 'metadata-only'),
  maxUploadSize: readNumber(import.meta.env.VITE_MAX_UPLOAD_SIZE, 52428800),
  allowedFileTypes: readList(import.meta.env.VITE_ALLOWED_FILE_TYPES, [
    'pptx',
    'pdf',
    'docx',
    'xlsx',
    'png',
    'jpg',
    'mp4',
    'txt',
    'md',
  ]),
}
