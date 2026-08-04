import assert from 'node:assert/strict'
import test from 'node:test'
import {
  countIpsProducts,
  filterProductsByKeyword,
  isSelectableProduct,
  uniqueSelectableProducts,
} from './productDimensionUtils.js'

const ips = [
  { id: 'iaas', name: 'IaaS' },
  { id: 'paas', name: 'PaaS' },
  { id: 'saas', name: 'SaaS' },
]

const products = [
  { id: 'cloud', name: '基础云', ipsId: 'iaas' },
  { id: 'gpu', name: 'GPU云服务器', ipsId: 'iaas' },
  { id: 'bcc', name: 'BCC', ipsId: 'iaas' },
  { id: 'qianfan', name: '千帆', ipsId: 'paas' },
  { id: 'digital-human', name: '数字人', ipsId: 'saas' },
]

test('counts all selectable products by stable product id', () => {
  const duplicatesAndUnavailable = [
    ...products,
    { ...products[0], packageId: 'duplicate-relation' },
    { id: 'disabled', ipsId: 'iaas', isEnabled: false },
    { id: 'deleted', ipsId: 'iaas', deletedAt: '2026-01-01T00:00:00Z' },
  ]

  assert.equal(countIpsProducts(ips[0], duplicatesAndUnavailable), 3)
  assert.equal(countIpsProducts(ips[1], duplicatesAndUnavailable), 1)
  assert.equal(countIpsProducts(ips[2], duplicatesAndUnavailable), 1)
  assert.equal(uniqueSelectableProducts(duplicatesAndUnavailable).length, 5)
})

test('does not treat missing or inactive products as selectable', () => {
  assert.equal(isSelectableProduct({ id: 'p1', ipsId: 'iaas' }), true)
  assert.equal(isSelectableProduct({ id: 'p2', ipsId: 'iaas', status: 'archived' }), false)
  assert.equal(isSelectableProduct({ id: 'p3', ipsId: 'iaas', isEnabled: false }), false)
  assert.equal(isSelectableProduct({ ipsId: 'iaas' }), false)
})

test('search changes visible products without changing category totals', () => {
  assert.equal(countIpsProducts(ips[0], products), 3)
  assert.deepEqual(filterProductsByKeyword(products, 'BCC').map((product) => product.id), ['bcc'])
  assert.equal(countIpsProducts(ips[0], products), 3)
  assert.equal(filterProductsByKeyword(products, '').length, 5)
})

test('filterProductsByKeyword matches product name and group name case-insensitively', () => {
  const searchable = [
    { id: 'p1', name: '千帆平台', groupName: 'AI Platform' },
    { id: 'p2', name: 'GPU 云', groupName: 'Compute' },
    { id: 'p3', name: '数字人', groupName: 'Media AI' },
  ]

  assert.equal(filterProductsByKeyword(searchable, ''), searchable)
  assert.deepEqual(filterProductsByKeyword(searchable, 'gpu').map((product) => product.id), ['p2'])
  assert.deepEqual(filterProductsByKeyword(searchable, 'MEDIA').map((product) => product.id), ['p3'])
  assert.deepEqual(filterProductsByKeyword(searchable, '不存在'), [])
})
