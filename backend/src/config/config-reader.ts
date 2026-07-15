export function readString(value: string | undefined, fallback: string): string {
  return String(value ?? fallback).trim() || fallback
}

export function readOptionalString(value: string | undefined): string | undefined {
  const normalizedValue = String(value ?? '').trim()
  return normalizedValue || undefined
}

export function readNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function readList(value: string | undefined, fallback: string[]): string[] {
  const rawValue = readString(value, fallback.join(','))
  return rawValue
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function normalizeApiPrefix(value: string): string {
  return value.replace(/^\/+|\/+$/g, '') || 'api/v1'
}
