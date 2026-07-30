export const OFFICE_PREVIEW_MIME_BY_EXTENSION = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
} as const

export type OfficePreviewExtension = keyof typeof OFFICE_PREVIEW_MIME_BY_EXTENSION

export interface OfficePreviewSource {
  fileVersionId: string
  version: number
  extension: string
  mimeType: string
  size: number
  checksum: string | null
  storageKey: string
}

export interface OfficePreviewArtifact {
  cacheKey: string
  cacheHit: boolean
  size: number
  path: string
}

export type OfficePreviewErrorKind =
  | 'NOT_CONFIGURED'
  | 'SOURCE_TOO_LARGE'
  | 'TIMEOUT'
  | 'CONVERSION_FAILED'
  | 'INVALID_OUTPUT'
  | 'SOURCE_CHANGED'

export class OfficePreviewError extends Error {
  constructor(readonly kind: OfficePreviewErrorKind) {
    super(`Office preview failed: ${kind}`)
    this.name = 'OfficePreviewError'
  }
}

export function isOfficePreviewSupported(mimeType: string, extension: string): boolean {
  const normalizedExtension = extension.trim().replace(/^\./, '').toLowerCase() as OfficePreviewExtension
  return OFFICE_PREVIEW_MIME_BY_EXTENSION[normalizedExtension] === mimeType.trim().toLowerCase()
}
