import { readList, readNumber, readString } from '../config-reader'

export interface UploadConfig {
  storageDriver: string
  localRoot: string
  maxSizeBytes: number
  allowedExtensions: string[]
  allowedMimeTypes: string[]
  sessionTtlSeconds: number
}

export function loadUploadConfig(env: NodeJS.ProcessEnv): UploadConfig {
  return {
    storageDriver: readString(env.FILE_STORAGE_DRIVER, 'local'),
    localRoot: readString(env.FILE_STORAGE_LOCAL_ROOT, './var/uploads'),
    maxSizeBytes: readNumber(env.FILE_UPLOAD_MAX_SIZE_BYTES, 10 * 1024 * 1024),
    allowedExtensions: readList(env.FILE_UPLOAD_ALLOWED_EXTENSIONS, ['pdf', 'pptx', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'txt']),
    allowedMimeTypes: readList(env.FILE_UPLOAD_ALLOWED_MIME_TYPES, [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'text/plain',
    ]),
    sessionTtlSeconds: readNumber(env.FILE_UPLOAD_SESSION_TTL_SECONDS, 900),
  }
}
