import { Transform } from 'class-transformer'

export function strictBooleanTransform(value: unknown): unknown {
  if (typeof value === 'boolean' || value === undefined || value === null) {
    return value
  }

  if (typeof value !== 'string') {
    return value
  }

  const normalized = value.trim().toLowerCase()

  if (normalized === 'true') {
    return true
  }

  if (normalized === 'false') {
    return false
  }

  return value
}

export function StrictBooleanQuery(): PropertyDecorator {
  return Transform(({ value }) => strictBooleanTransform(value))
}
