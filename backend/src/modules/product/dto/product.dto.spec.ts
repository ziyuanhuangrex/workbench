import 'reflect-metadata'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { CreateProductDto } from './create-product.dto'
import { ListProductsQueryDto } from './list-products-query.dto'
import { UpdateProductDto } from './update-product.dto'

describe('Product DTO validation', () => {
  it('requires category when creating a product', async () => {
    const dto = plainToInstance(CreateProductDto, {
      code: 'missing-category',
      name: '缺少分类产品',
      ipsId: 'iaas',
    })

    const errors = await validate(dto)

    expect(errors.some((error) => error.property === 'category')).toBe(true)
  })

  it('rejects empty category when creating a product', async () => {
    const dto = plainToInstance(CreateProductDto, {
      code: 'empty-category',
      name: '空分类产品',
      ipsId: 'iaas',
      category: '   ',
    })

    const errors = await validate(dto)

    expect(errors.some((error) => error.property === 'category')).toBe(true)
  })

  it('accepts category as an optional update field', async () => {
    const dto = plainToInstance(UpdateProductDto, {
      category: ' 大模型 ',
      version: 1,
    })

    const errors = await validate(dto)

    expect(errors).toHaveLength(0)
    expect(dto.category).toBe('大模型')
  })

  it('does not allow code to be updated', async () => {
    const dto = plainToInstance(UpdateProductDto, {
      code: 'new-code',
      version: 1,
    })

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    })

    expect(errors.some((error) => error.property === 'code')).toBe(true)
  })

  it('allows category as a sort field', async () => {
    const dto = plainToInstance(ListProductsQueryDto, {
      page: 1,
      pageSize: 20,
      sortBy: 'category',
      sortOrder: 'asc',
    })

    const errors = await validate(dto)

    expect(errors).toHaveLength(0)
  })
})
