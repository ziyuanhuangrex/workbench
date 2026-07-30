import { readNumber, readOptionalString, readString } from '../config-reader'

export interface OfficePreviewConfig {
  converterPath?: string
  cacheRoot: string
  timeoutMs: number
  maxSourceSizeBytes: number
  maxOutputSizeBytes: number
  maxConcurrentConversions: number
  converterSchemaVersion: string
}

export function loadOfficePreviewConfig(env: NodeJS.ProcessEnv): OfficePreviewConfig {
  return {
    converterPath: readOptionalString(env.OFFICE_PREVIEW_CONVERTER_PATH),
    cacheRoot: readString(env.OFFICE_PREVIEW_CACHE_ROOT, './var/previews'),
    timeoutMs: readNumber(env.OFFICE_PREVIEW_TIMEOUT_MS, 30_000),
    maxSourceSizeBytes: readNumber(env.OFFICE_PREVIEW_MAX_SOURCE_SIZE_BYTES, 10 * 1024 * 1024),
    maxOutputSizeBytes: readNumber(env.OFFICE_PREVIEW_MAX_OUTPUT_SIZE_BYTES, 50 * 1024 * 1024),
    maxConcurrentConversions: readNumber(env.OFFICE_PREVIEW_MAX_CONCURRENT_CONVERSIONS, 2),
    converterSchemaVersion: readString(env.OFFICE_PREVIEW_CONVERTER_SCHEMA_VERSION, 'libreoffice-pdf-v1'),
  }
}
