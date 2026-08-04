/**
 * ------------------------------------------------------------------
 * File Name   : ProductDimension.jsx
 * Module      : UI 组件
 * Description : 展示 IPS 与产品列表的产品维度筛选。
 * Responsibilities :
 *   - 渲染 IPS 分段选择。
 *   - 支持产品关键词搜索。
 *   - 展示可点击的产品卡片。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { useMemo, useState } from 'react'
import { countIpsProducts, filterProductsByKeyword, uniqueSelectableProducts } from './productDimensionUtils.js'

export default function ProductDimension({
  ipsItems = [],
  products = [],
  allProducts = products,
  productDataStatus = 'ready',
  activeIps,
  activeProduct,
  onIpsSelect,
  onProductSelect,
}) {
  const [productSearch, setProductSearch] = useState('')
  const selectableProducts = useMemo(() => uniqueSelectableProducts(products), [products])
  const filteredProducts = useMemo(() => filterProductsByKeyword(selectableProducts, productSearch), [productSearch, selectableProducts])

  return (
    <section className="dimensionCard productDimensionCard">
      <div className="sectionTitle compactTitle">
        <div>
          <p className="eyebrow">产品维度</p>
          <h2>产品维度</h2>
        </div>
        <span>{activeProduct?.name ?? activeIps?.name ?? '全部产品'}</span>
      </div>

      <div className="ipsSegment">
        {ipsItems.map((ips) => (
          <button
            key={ips.id}
            className={ips.id === activeIps?.id ? 'ipsButton active' : 'ipsButton'}
            onClick={() => onIpsSelect(ips)}
          >
            <strong>{ips.name}</strong>
            <span>{productDataStatus === 'ready' ? `${countIpsProducts(ips, allProducts)} 产品` : '— 产品'}</span>
          </button>
        ))}
      </div>

      <div className="productListPanel">
        <div className="dimensionSubHeader">
          <span>{activeIps ? `${activeIps.name} 下的产品` : '全部产品'}</span>
          <small>当前显示 {filteredProducts.length} 个产品</small>
        </div>

        <label className="productSearchBox">
          <input
            value={productSearch}
            onChange={(event) => setProductSearch(event.target.value)}
            placeholder="搜索产品，如“千帆 / GPU / 数字人”"
          />
        </label>

        <div className="productDimensionList">
          {filteredProducts.length > 0 ? (
            filteredProducts.map((product) => (
              <button
                key={product.id}
                className={product.id === activeProduct?.id ? 'productDimensionItem active' : 'productDimensionItem'}
                onClick={() => onProductSelect(product)}
                title={product.name}
              >
                <strong className="productTitleText">{product.name}</strong>
                <div className="productTagList">
                  <span className="productTag">{product.groupName}</span>
                </div>
              </button>
            ))
          ) : (
            <div className="productEmpty">未找到匹配产品</div>
          )}
        </div>
      </div>
    </section>
  )
}
