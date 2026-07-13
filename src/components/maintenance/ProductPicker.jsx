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

const productAttributeOptions = ['基础云', 'AI', '数据库', '安全', '存储', '网络', '大模型', '智能应用', '行业方案']

export default function ProductPicker({
  ipsItems,
  selectedIps,
  selectedProduct,
  filteredProducts,
  productSearch,
  productFormOpen,
  productForm,
  editingPackage,
  getProductBadges,
  onProductSearchChange,
  onProductSelect,
  onOpenProductForm,
  onCloseProductForm,
  onProductFormFieldChange,
  onCreateProduct,
}) {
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
              <button type="button" onClick={onCloseProductForm}>关闭</button>
            </div>

            <div className="formGrid">
              <label>
                产品名称
                <input
                  value={productForm.productName}
                  onChange={(event) => onProductFormFieldChange('productName', event.target.value)}
                  placeholder="请输入产品名称"
                  required
                />
              </label>
              <label>
                IPS 大类
                <select
                  value={productForm.ipsId}
                  onChange={(event) => onProductFormFieldChange('ipsId', event.target.value)}
                  required
                >
                  {ipsItems.map((ips) => (
                    <option key={ips.id} value={ips.id}>{ips.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              一级属性
              <select
                value={productForm.categoryName}
                onChange={(event) => onProductFormFieldChange('categoryName', event.target.value)}
                required
              >
                <option value="">请选择一级属性</option>
                {productAttributeOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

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
                  <option value="backup">backup</option>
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
              <button type="button" onClick={onCreateProduct}>保存并选中产品</button>
              <button type="button" onClick={onCloseProductForm}>取消</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
