import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getPrimaryAttributeOptions,
  getProductCreateErrorFeedback,
  getProductFormErrors,
  mergeCreatedProduct,
  resolvePrimaryAttribute,
  validatePrimaryAttribute,
  validateProductForm,
} from './productCreationUtils.js'

const products = [
  { id: 'a', ipsId: 'iaas', categoryName: '基础云' },
  { id: 'b', ipsId: 'iaas', categoryName: '基础云' },
  { id: 'c', ipsId: 'paas', categoryName: 'AI' },
]

test('primary attributes are derived per IPS and equivalent values reuse the canonical spelling', () => {
  assert.deepEqual(getPrimaryAttributeOptions(products, 'iaas'), ['基础云'])
  assert.equal(resolvePrimaryAttribute(' 基础云 ', products, 'iaas'), '基础云')
  assert.equal(resolvePrimaryAttribute(' 新属性 ', products, 'iaas'), '新属性')
})

test('primary attribute and product form validation rejects unsafe or incomplete input', () => {
  assert.equal(validatePrimaryAttribute('   '), '请输入一级属性名称。')
  assert.match(validatePrimaryAttribute('<script>'), /不允许/)
  assert.match(validatePrimaryAttribute('x'.repeat(65)), /64/)
  assert.match(validateProductForm({ productName: '', ipsId: 'iaas', categoryName: '基础云' }), /产品名称/)
  assert.equal(validateProductForm({ productName: '新产品', ipsId: 'iaas', categoryName: '新属性' }), '')
})

test('required product errors match the frontend and backend create contract', () => {
  assert.deepEqual(getProductFormErrors({ productName: '', ipsId: 'iaas', categoryName: '' }), {
    productName: '请输入产品名称',
    categoryName: '请选择或新增一级属性',
  })
  assert.deepEqual(getProductFormErrors({ productName: '产品', ipsId: '', categoryName: '属性' }), {
    ipsId: '请选择IPS大类',
  })
  assert.deepEqual(getProductFormErrors({ productName: '产品', ipsId: 'iaas', categoryName: '属性' }), {})
  assert.match(getProductFormErrors({ productName: 'x'.repeat(121), ipsId: 'iaas', categoryName: '属性' }).productName, /120/)
})

test('backend validation and conflict errors map to safe field feedback', () => {
  assert.deepEqual(getProductCreateErrorFeedback({
    status: 400,
    code: 'VALIDATION_ERROR',
    details: [{ field: 'category', messages: ['category must not contain HTML delimiters'] }],
  }), {
    form: '请检查标记的字段后重试。',
    fields: { categoryName: '请选择或新增有效的一级属性' },
  })
  assert.equal(getProductCreateErrorFeedback({ status: 409, code: 'CONFLICT', message: 'Product name already exists' }).fields.productName, '已存在同名产品，请使用其他名称')
  assert.equal(getProductCreateErrorFeedback(new Error('Prisma internal path')).form, '产品保存失败，请稍后重试。')
})

test('created products are merged by stable id without duplicates', () => {
  const created = { id: 'new', name: '新产品' }
  assert.deepEqual(mergeCreatedProduct([{ id: 'old' }], created), [created, { id: 'old' }])
  assert.deepEqual(mergeCreatedProduct([{ id: 'new', name: '旧返回' }], created), [created])
})
