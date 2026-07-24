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
import { validateFrontendEnvironment } from './runtimeConfigValidation.js'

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

const viteEnv = import.meta.env ?? {}
const validatedEnvironment = validateFrontendEnvironment(viteEnv)
const env = validatedEnvironment.appEnv
const isProduction = validatedEnvironment.production

export const appConfig = {
  appName: readString(viteEnv.VITE_APP_NAME, 'Manufacturing Knowledge Workbench'),
  env,
  isProduction,
  dataSource: validatedEnvironment.dataSource,
  apiBaseUrl: validatedEnvironment.apiBaseUrl,
  authProvider: validatedEnvironment.authProvider,
  devUsername: readString(viteEnv.VITE_DEV_USERNAME, 'dev-system-admin'),
  enableDemoData: readBoolean(viteEnv.VITE_ENABLE_DEMO_DATA, env !== 'production'),
  enableMockApi: readBoolean(viteEnv.VITE_ENABLE_MOCK_API, env !== 'production'),
  enableUpload: readBoolean(viteEnv.VITE_ENABLE_UPLOAD, true),
  enableAiAssistant: readBoolean(viteEnv.VITE_ENABLE_AI_ASSISTANT, true),
  enableDevTools: readBoolean(viteEnv.VITE_ENABLE_DEV_TOOLS, env !== 'production'),
  enableResetButton: readBoolean(viteEnv.VITE_ENABLE_RESET_BUTTON, env !== 'production'),
  fileUploadMode: validatedEnvironment.uploadMode,
  maxUploadSize: readNumber(viteEnv.VITE_MAX_UPLOAD_SIZE, 52428800),
  allowedFileTypes: readList(viteEnv.VITE_ALLOWED_FILE_TYPES, [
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
