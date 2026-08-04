export function filterProductsByKeyword(products = [], searchText = '') {
  const keyword = String(searchText ?? '').trim().toLowerCase()
  if (!keyword) return products

  return products.filter((product) =>
    [product?.name, product?.groupName].some((text) =>
      String(text ?? '').toLowerCase().includes(keyword),
    ),
  )
}

export function isSelectableProduct(product) {
  if (!product?.id || product.deletedAt) return false
  if (product.isEnabled === false) return false

  const status = String(product.status ?? '').trim().toLowerCase()
  return !['archived', 'disabled', 'deleted', 'inactive'].includes(status)
}

export function uniqueSelectableProducts(products = []) {
  const unique = new Map()
  for (const product of products) {
    if (!isSelectableProduct(product) || unique.has(product.id)) continue
    unique.set(product.id, product)
  }
  return Array.from(unique.values())
}

export function countIpsProducts(ips, products = []) {
  if (Array.isArray(products)) {
    return uniqueSelectableProducts(products).filter((product) => product.ipsId === ips?.id).length
  }
  return 0
}
