/**
 * ------------------------------------------------------------------
 * File Name   : ProductPicker.jsx
 * Module      : UI 组件
 * Description : 渲染资料维护表单中的产品搜索选择和新增产品弹窗。
 * Responsibilities :
 *   - 展示产品搜索结果和当前选中产品。
 *   - 提供新增产品表单入口。
 *   - 保持产品标签和 IPS 选择上下文展示。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { getPrimaryAttributeOptions, getProductCreateErrorFeedback, getProductFormErrors, normalizePrimaryAttribute, resolvePrimaryAttribute, validatePrimaryAttribute } from '../../utils/productCreationUtils.js'

export default function ProductPicker({
  ipsItems,
  selectedIps,
  selectedProduct,
  filteredProducts,
  products,
  productSearch,
  productFormOpen,
  productForm,
  productCreateLoading,
  productCreateError,
  editingPackage,
  getProductBadges,
  onProductSearchChange,
  onProductSelect,
  onOpenProductForm,
  onCloseProductForm,
  onProductFormFieldChange,
  onCreateProduct,
}) {
  const [newAttributeOpen, setNewAttributeOpen] = useState(false)
  const [newAttribute, setNewAttribute] = useState('')
  const [newAttributeError, setNewAttributeError] = useState('')
  const [formSubmitted, setFormSubmitted] = useState(false)
  const productNameRef = useRef(null)
  const ipsRef = useRef(null)
  const categoryRef = useRef(null)
  const primaryAttributeOptions = useMemo(() => getPrimaryAttributeOptions(products, productForm.ipsId), [productForm.ipsId, products])
  const clientFieldErrors = useMemo(() => getProductFormErrors(productForm), [productForm])
  const serverFeedback = useMemo(() => getProductCreateErrorFeedback(productCreateError), [productCreateError])
  const visibleFieldErrors = {
    ...(formSubmitted ? clientFieldErrors : {}),
    ...serverFeedback.fields,
  }
  const formError = serverFeedback.form || (formSubmitted && Object.keys(clientFieldErrors).length > 0
    ? '请完善以下必填信息后再保存。'
    : '')

  useEffect(() => {
    setNewAttributeOpen(false)
    setNewAttribute('')
    setNewAttributeError('')
  }, [productForm.ipsId])

  useEffect(() => {
    if (!productFormOpen) setFormSubmitted(false)
  }, [productFormOpen])

  function focusFirstInvalid(errors) {
    const firstInvalidRef = errors.productName ? productNameRef : errors.ipsId ? ipsRef : errors.categoryName ? categoryRef : null
    firstInvalidRef?.current?.focus()
    firstInvalidRef?.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }

  function handleSubmit() {
    setFormSubmitted(true)
    if (Object.keys(clientFieldErrors).length > 0) {
      focusFirstInvalid(clientFieldErrors)
      return
    }
    onCreateProduct()
  }

  function handleClose() {
    setFormSubmitted(false)
    onCloseProductForm()
  }

  function confirmNewAttribute() {
    const normalized = normalizePrimaryAttribute(newAttribute)
    const error = validatePrimaryAttribute(normalized)
    if (error) {
      setNewAttributeError(error)
      return
    }
    onProductFormFieldChange('categoryName', resolvePrimaryAttribute(normalized, products, productForm.ipsId))
    setNewAttributeOpen(false)
    setNewAttribute('')
    setNewAttributeError('')
  }

  const selectedAttribute = normalizePrimaryAttribute(productForm.categoryName)
  const displayedOptions = selectedAttribute && !primaryAttributeOptions.some((option) => option.toLocaleLowerCase() === selectedAttribute.toLocaleLowerCase())
    ? [selectedAttribute, ...primaryAttributeOptions]
    : primaryAttributeOptions

  return (
    <section className="productPickerBlock">
      <div className="dimensionSubHeader">
        <span>选择产品</span>
        <small>{selectedIps?.name ?? '未选择 IPS'} · {filteredProducts.length} 个匹配</small>
      </div>

      <div className="adminProductToolbar">
        <button type="button" className="inlineCreateButton" onClick={onOpenProductForm}>
          + 添加产品
        </button>
      </div>

      <div className="adminProductSearchBox">
        <input
          value={productSearch}
          onChange={(event) => onProductSearchChange(event.target.value)}
          placeholder="输入关键词搜索产品"
        />
      </div>

      <div className="adminProductResults">
        {filteredProducts.length > 0 ? (
          filteredProducts.map((product) => (
            <button
              key={product.id}
              type="button"
              className={product.id === editingPackage.productId ? 'adminProductResult active' : 'adminProductResult'}
              onClick={() => onProductSelect(product)}
            >
              <strong>{product.name}</strong>
              <div className="adminProductBadges">
                {getProductBadges(product).slice(0, 5).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </button>
          ))
        ) : (
          <div className="productEmpty">暂无匹配产品，可点击添加产品。</div>
        )}
      </div>

      {selectedProduct ? (
        <div className="selectedProductCard">
          <div>
            <strong>{selectedProduct.name}</strong>
          </div>
          <div className="productTagList">
            {getProductBadges(selectedProduct).slice(0, 6).map((tag) => (
              <span key={tag} className="productTag">{tag}</span>
            ))}
          </div>
        </div>
      ) : (
        <div className="productEmpty">请先选择一个产品，或新增产品后自动回填。</div>
      )}

      {productFormOpen && (
        <div className="productModalBackdrop">
          <section className="productModal" role="dialog" aria-modal="true" aria-label="添加产品">
            <div className="sectionTitle compactTitle">
              <div>
                <p className="eyebrow">产品维护</p>
                <h2>添加产品</h2>
              </div>
              <button type="button" onClick={handleClose}>关闭</button>
            </div>

            {formError && <div className="productFormAlert" role="alert" aria-live="assertive">{formError}</div>}

            <div className="formGrid">
              <label className={visibleFieldErrors.productName ? 'fieldWithError' : ''}>
                <span>产品名称 <span className="requiredIndicator" aria-hidden="true">*</span></span>
                <input
                  ref={productNameRef}
                  value={productForm.productName}
                  onChange={(event) => onProductFormFieldChange('productName', event.target.value)}
                  placeholder="请输入产品名称"
                  required
                  aria-invalid={Boolean(visibleFieldErrors.productName)}
                  aria-describedby={visibleFieldErrors.productName ? 'product-name-error' : undefined}
                />
                {visibleFieldErrors.productName && <span id="product-name-error" className="fieldError">{visibleFieldErrors.productName}</span>}
              </label>
              <label className={visibleFieldErrors.ipsId ? 'fieldWithError' : ''}>
                <span>IPS 大类 <span className="requiredIndicator" aria-hidden="true">*</span></span>
                <select
                  ref={ipsRef}
                  value={productForm.ipsId}
                  onChange={(event) => onProductFormFieldChange('ipsId', event.target.value)}
                  required
                  aria-invalid={Boolean(visibleFieldErrors.ipsId)}
                  aria-describedby={visibleFieldErrors.ipsId ? 'product-ips-error' : undefined}
                >
                  {ipsItems.map((ips) => (
                    <option key={ips.id} value={ips.id}>{ips.name}</option>
                  ))}
                </select>
                {visibleFieldErrors.ipsId && <span id="product-ips-error" className="fieldError">{visibleFieldErrors.ipsId}</span>}
              </label>
            </div>

            <div className="primaryAttributeField">
              <label className={visibleFieldErrors.categoryName ? 'fieldWithError' : ''}>
                <span>一级属性 <span className="requiredIndicator" aria-hidden="true">*</span></span>
                <select
                  ref={categoryRef}
                  value={productForm.categoryName}
                  onChange={(event) => onProductFormFieldChange('categoryName', event.target.value)}
                  required
                  aria-invalid={Boolean(visibleFieldErrors.categoryName)}
                  aria-describedby={visibleFieldErrors.categoryName ? 'product-category-error' : undefined}
                >
                  <option value="">请选择一级属性</option>
                  {displayedOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
                {visibleFieldErrors.categoryName && <span id="product-category-error" className="fieldError">{visibleFieldErrors.categoryName}</span>}
              </label>
              <button type="button" className="inlineCreateButton" onClick={() => setNewAttributeOpen(true)}>新增一级属性</button>
            </div>
            {newAttributeOpen && (
              <div className="inlineAttributeEditor">
                <input value={newAttribute} onChange={(event) => { setNewAttribute(event.target.value); setNewAttributeError('') }} placeholder="输入新的一级属性" maxLength={64} />
                <button type="button" onClick={confirmNewAttribute}>确认新增</button>
                <button type="button" onClick={() => { setNewAttributeOpen(false); setNewAttributeError('') }}>取消</button>
                {newAttributeError && <span className="fieldError" role="alert">{newAttributeError}</span>}
              </div>
            )}

            <label>
              二级属性 / 标签
              <input
                value={productForm.tags}
                onChange={(event) => onProductFormFieldChange('tags', event.target.value)}
                placeholder="例如 大模型、云托管、IDC、售前材料"
              />
            </label>

            <div className="formGrid">
              <label>
                负责人
                <input
                  value={productForm.owner}
                  onChange={(event) => onProductFormFieldChange('owner', event.target.value)}
                  placeholder="产品负责人"
                />
              </label>
              <label>
                状态
                <select
                  value={productForm.status}
                  onChange={(event) => onProductFormFieldChange('status', event.target.value)}
                >
                  <option value="active">active</option>
                  <option value="archived">archived</option>
                </select>
              </label>
            </div>

            <label>
              产品描述
              <textarea
                value={productForm.description}
                onChange={(event) => onProductFormFieldChange('description', event.target.value)}
                placeholder="说明产品能力、适用客户或维护备注"
              />
            </label>

            <div className="formActions">
              <button type="button" onClick={handleSubmit} disabled={productCreateLoading}>{productCreateLoading ? '保存中…' : '保存并选中产品'}</button>
              <button type="button" onClick={handleClose}>取消</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
