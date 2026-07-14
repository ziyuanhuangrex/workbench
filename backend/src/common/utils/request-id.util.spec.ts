import { resolveRequestId } from './request-id.util'

describe('request id utils', () => {
  it('keeps a valid external request id', () => {
    expect(resolveRequestId('test-request-123')).toBe('test-request-123')
  })

  it('replaces an invalid external request id', () => {
    const requestId = resolveRequestId('bad request id with spaces')

    expect(requestId).not.toBe('bad request id with spaces')
    expect(requestId.length).toBeGreaterThan(0)
  })
})
