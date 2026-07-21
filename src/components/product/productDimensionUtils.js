export function filterProductsByKeyword(products = [], searchText = '') {
  const keyword = String(searchText ?? '').trim().toLowerCase()
  if (!keyword) return products

  return products.filter((product) =>
    [product?.name, product?.groupName].some((text) =>
      String(text ?? '').toLowerCase().includes(keyword),
    ),
  )
}

export function countIpsProducts(ips) {
  return (ips?.children ?? []).reduce((total, child) => total + (child?.products ?? []).length, 0)
}