import { buildContentDisposition, sanitizeHeaderFilename } from './content-disposition.util'

describe('content disposition utilities', () => {
  it('sanitizes CRLF and path separators from header filenames', () => {
    expect(sanitizeHeaderFilename('报价\r\nInjected: x/../demo.pdf')).toBe('报价  Injected: x_.._demo.pdf')
  })

  it('builds ASCII fallback and RFC5987 encoded filename', () => {
    const header = buildContentDisposition('attachment', '方案材料.pdf')

    expect(header).toContain('attachment; filename="____.pdf"')
    expect(header).toContain("filename*=UTF-8''%E6%96%B9%E6%A1%88%E6%9D%90%E6%96%99.pdf")
  })
})
