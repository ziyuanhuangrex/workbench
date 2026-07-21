import { Transform } from 'class-transformer'

export function normalizeEmailTransform(value: unknown): unknown {
  if (value === undefined || value === null) {
    return value
  }

  if (typeof value !== 'string') {
    return value
  }

  return value.trim().toLowerCase()
}

export function NormalizeEmail(): PropertyDecorator {
  return Transform(({ value }) => normalizeEmailTransform(value))
}
