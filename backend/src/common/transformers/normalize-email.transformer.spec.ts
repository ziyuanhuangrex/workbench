import { plainToInstance } from 'class-transformer'
import { IsEmail, IsOptional, validate } from 'class-validator'
import { NormalizeEmail, normalizeEmailTransform } from './normalize-email.transformer'

class EmailDto {
  @IsOptional()
  @NormalizeEmail()
  @IsEmail()
  email?: string
}

describe('normalizeEmailTransform', () => {
  it.each([
    [' ALICE@EXAMPLE.COM ', 'alice@example.com'],
    ['alice@example.com', 'alice@example.com'],
    [undefined, undefined],
    [null, null],
  ])('normalizes %p to %p', (input, expected) => {
    expect(normalizeEmailTransform(input)).toBe(expected)
  })

  it('leaves non-string values unchanged for validator rejection', () => {
    const value = 123

    expect(normalizeEmailTransform(value)).toBe(value)
  })

  it('lets IsEmail validate normalized valid emails', async () => {
    const dto = plainToInstance(EmailDto, {
      email: ' ALICE@EXAMPLE.COM ',
    })

    const errors = await validate(dto)

    expect(dto.email).toBe('alice@example.com')
    expect(errors).toHaveLength(0)
  })

  it.each(['not-email', '   '])('lets IsEmail reject invalid normalized email %p', async (email) => {
    const dto = plainToInstance(EmailDto, {
      email,
    })

    const errors = await validate(dto)

    expect(errors).toHaveLength(1)
    expect(errors[0].property).toBe('email')
  })

  it('keeps missing email undefined', async () => {
    const dto = plainToInstance(EmailDto, {})

    const errors = await validate(dto)

    expect(dto.email).toBeUndefined()
    expect(errors).toHaveLength(0)
  })
})
