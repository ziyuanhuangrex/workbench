import assert from 'node:assert/strict'
import test from 'node:test'
import { createApiProductRepository, mapCreateProductPayload } from './apiProductRepository.js'

test('maps product create form to the backend DTO without UI-only fields', () => {
  const payload = mapCreateProductPayload({
    productName: ' 新产品 ',
    ipsId: 'iaas',
    categoryName: ' 新属性 ',
    tags: '云, 托管',
    status: 'active',
  })
  assert.match(payload.code, /^product-\d+$/)
  assert.deepEqual({ ...payload, code: undefined }, {
    code: undefined,
    name: '新产品',
    ipsId: 'iaas',
    category: '新属性',
    description: undefined,
    owner: undefined,
    tags: ['云', '托管'],
    isEnabled: true,
  })
})

test('uses the real returned product id and normalized API product fields', async () => {
  const calls = []
  const repository = createApiProductRepository({
    client: {
      post: async (path, payload) => {
        calls.push([path, payload])
        return { id: 'real-id', code: 'product-real', name: '新产品', ipsId: 'iaas', category: '新属性', isEnabled: true, tags: ['云'] }
      },
    },
  })
  const result = await repository.create({ productName: '新产品', ipsId: 'iaas', categoryName: '新属性' })
  assert.equal(result.success, true)
  assert.equal(result.data.id, 'real-id')
  assert.equal(calls[0][0], '/products')
  assert.equal(calls[0][1].ipsId, 'iaas')
})
