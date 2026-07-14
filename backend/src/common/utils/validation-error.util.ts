import type { ValidationError } from 'class-validator'

export interface ValidationErrorDetail {
  field: string
  messages: string[]
}

function collectValidationErrors(error: ValidationError, parentPath = ''): ValidationErrorDetail[] {
  const fieldPath = parentPath ? `${parentPath}.${error.property}` : error.property
  const messages = Object.values(error.constraints ?? {})
  const current = messages.length > 0 ? [{ field: fieldPath, messages }] : []
  const children = (error.children ?? []).flatMap((child) => collectValidationErrors(child, fieldPath))

  return [...current, ...children]
}

export function formatValidationErrors(errors: ValidationError[]): ValidationErrorDetail[] {
  return errors.flatMap((error) => collectValidationErrors(error))
}
