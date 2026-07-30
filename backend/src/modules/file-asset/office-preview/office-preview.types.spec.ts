import { isOfficePreviewSupported } from './office-preview.types'

describe('Office preview type recognition', () => {
  it.each([
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ])('accepts %s with its exact MIME type', (extension, mimeType) => {
    expect(isOfficePreviewSupported(mimeType, extension)).toBe(true)
  })

  it.each([
    ['pdf', 'application/pdf'],
    ['doc', 'application/msword'],
    ['docx', 'application/octet-stream'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ])('rejects unsupported or mismatched %s input', (extension, mimeType) => {
    expect(isOfficePreviewSupported(mimeType, extension)).toBe(false)
  })
})
