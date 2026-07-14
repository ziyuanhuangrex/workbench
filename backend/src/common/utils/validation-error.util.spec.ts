import type { ValidationError } from 'class-validator'
import { formatValidationErrors } from './validation-error.util'

describe('validation error utils', () => {
  it('converts validation errors to stable details', () => {
    const errors: ValidationError[] = [
      {
        property: 'page',
        constraints: {
          min: 'page must not be less than 1',
        },
      },
    ]

    expect(formatValidationErrors(errors)).toEqual([
      {
        field: 'page',
        messages: ['page must not be less than 1'],
      },
    ])
  })
})
