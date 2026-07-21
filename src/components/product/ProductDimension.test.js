import assert from 'node:assert/strict'
import test from 'node:test'
import { countIpsProducts, filterProductsByKeyword } from './productDimensionUtils.js'

test('filterProductsByKeyword returns original products when keyword is empty', () => {
  const products = [
    { id: 'p1', name: '千帆平台', groupName: 'AI' },
    { id: 'p2', name: 'GPU 云', groupName: '算力' },
  ]

  assert.equal(filterProductsByKeyword(products, ''), products)
  assert.equal(filterProductsByKeyword(products, '   '), products)
})

test('filterProductsByKeyword matches product name and group name case-insensitively', () => {
  const products = [
    { id: 'p1', name: '千帆平台', groupName: 'AI Platform' },
    { id: 'p2', name: 'GPU 云', groupName: 'Compute' },
    { id: 'p3', name: '数字人', groupName: 'Media AI' },
  ]

  assert.deepEqual(filterProductsByKeyword(products, 'gpu').map((product) => product.id), ['p2'])
  assert.deepEqual(filterProductsByKeyword(products, 'MEDIA').map((product) => product.id), ['p3'])
  assert.deepEqual(filterProductsByKeyword(products, '不存在'), [])
})

test('countIpsProducts tolerates missing children and child products', () => {
  assert.equal(countIpsProducts({ id: 'empty' }), 0)
  assert.equal(countIpsProducts({ id: 'partial', children: [{ products: [{ id: 'p1' }] }, {}, { products: [{ id: 'p2' }, { id: 'p3' }] }] }), 3)
})