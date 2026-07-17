export function buildContentDisposition(disposition: 'attachment' | 'inline', filename: string): string {
  const sanitizedFilename = sanitizeHeaderFilename(filename)
  const asciiFallback = createAsciiFallback(sanitizedFilename)
  const encodedFilename = encodeRFC5987ValueChars(sanitizedFilename)

  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`
}

export function sanitizeHeaderFilename(value: string): string {
  const filename = String(value || 'download')
    .replace(/[\r\n]/g, ' ')
    .replace(/[\\/]/g, '_')
    .replace(/\0/g, '')
    .trim()

  return filename || 'download'
}

function createAsciiFallback(value: string): string {
  const fallback = value
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/["%;]/g, '_')
    .trim()

  return fallback || 'download'
}

function encodeRFC5987ValueChars(value: string): string {
  return encodeURIComponent(value).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}
