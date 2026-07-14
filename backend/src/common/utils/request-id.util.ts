import { randomUUID } from 'node:crypto'

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/

export function isValidRequestId(value: unknown): value is string {
  return typeof value === 'string' && REQUEST_ID_PATTERN.test(value.trim())
}

export function createRequestId(): string {
  return randomUUID()
}

export function resolveRequestId(incomingRequestId: unknown): string {
  if (isValidRequestId(incomingRequestId)) {
    return incomingRequestId.trim()
  }

  return createRequestId()
}
