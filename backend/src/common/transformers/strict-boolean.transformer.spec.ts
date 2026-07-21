import { plainToInstance } from 'class-transformer'
import { IsBoolean, IsOptional, validate } from 'class-validator'
import { StrictBooleanQuery, strictBooleanTransform } from './strict-boolean.transformer'

class StrictBooleanQueryDto {
  @IsOptional()
  @StrictBooleanQuery()
  @IsBoolean()
  value?: boolean
}

describe('strictBooleanTransform', () => {
  it.each([
    [true, true],
    [false, false],
    ['true', true],
    ['false', false],
    [' TRUE ', true],
    [' FALSE ', false],
    [undefined, undefined],
  ])('converts %p to %p', (input, expected) => {
    expect(strictBooleanTransform(input)).toBe(expected)
  })

  it.each(['1', '0', 'yes', 'no', 'abc', ''])('leaves invalid boolean query value %p unchanged', (input) => {
    expect(strictBooleanTransform(input)).toBe(input)
  })

  it('lets IsBoolean reject invalid boolean query strings', async () => {
    const dto = plainToInstance(StrictBooleanQueryDto, {
      value: 'yes',
    })

    const errors = await validate(dto)

    expect(dto.value).toBe('yes')
    expect(errors).toHaveLength(1)
    expect(errors[0].property).toBe('value')
  })

  it('keeps missing boolean query values undefined', async () => {
    const dto = plainToInstance(StrictBooleanQueryDto, {})

    const errors = await validate(dto)

    expect(dto.value).toBeUndefined()
    expect(errors).toHaveLength(0)
  })
})
