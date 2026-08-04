import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('product dialog keeps existing attributes and exposes an explicit create flow', () => {
  const source = readFileSync(new URL('./ProductPicker.jsx', import.meta.url), 'utf8')
  assert.match(source, /getPrimaryAttributeOptions\(products, productForm\.ipsId\)/)
  assert.match(source, /新增一级属性/)
  assert.match(source, /确认新增/)
  assert.match(source, /resolvePrimaryAttribute/)
  assert.match(source, /disabled=\{productCreateLoading\}/)
  assert.match(source, /保存中…/)
  assert.match(source, /role="alert"/)
})

test('product dialog exposes submitted validation without blocking the validation trigger', () => {
  const source = readFileSync(new URL('./ProductPicker.jsx', import.meta.url), 'utf8')
  assert.match(source, /const \[formSubmitted, setFormSubmitted\]/)
  assert.match(source, /请完善以下必填信息后再保存。/)
  assert.match(source, /请输入产品名称/)
  assert.match(source, /getProductFormErrors\(productForm\)/)
  assert.match(source, /onClick=\{handleSubmit\} disabled=\{productCreateLoading\}/)
  assert.match(source, /if \(Object\.keys\(clientFieldErrors\)\.length > 0\) \{[\s\S]*?return[\s\S]*?onCreateProduct\(\)/)
  assert.doesNotMatch(source, /disabled=\{[^}]*clientFieldErrors/)
})

test('required product fields expose stable accessible error relationships and first-error focus', () => {
  const source = readFileSync(new URL('./ProductPicker.jsx', import.meta.url), 'utf8')
  assert.equal(source.match(/className="requiredIndicator"/g)?.length, 3)
  assert.match(source, /aria-live="assertive"/)
  assert.match(source, /aria-invalid=\{Boolean\(visibleFieldErrors\.productName\)\}/)
  assert.match(source, /aria-describedby=\{visibleFieldErrors\.productName \? 'product-name-error'/)
  assert.match(source, /id="product-category-error"/)
  assert.match(source, /errors\.productName \? productNameRef : errors\.ipsId \? ipsRef : errors\.categoryName \? categoryRef/)
  assert.match(source, /\.current\?\.focus\(\)/)
  assert.match(source, /if \(!productFormOpen\) setFormSubmitted\(false\)/)
})

test('product dialog no longer relies on a fixed primary attribute array', () => {
  const source = readFileSync(new URL('./ProductPicker.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /const productAttributeOptions = \[/)
  assert.doesNotMatch(source, /<option value="backup">backup<\/option>/)
})
