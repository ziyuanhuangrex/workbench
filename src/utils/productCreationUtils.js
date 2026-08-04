const IPS_IDS = new Set(['iaas', 'paas', 'saas'])
const PRIMARY_ATTRIBUTE_MAX_LENGTH = 64

export function normalizePrimaryAttribute(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ')
}

export function validatePrimaryAttribute(value) {
  const normalized = normalizePrimaryAttribute(value)
  if (!normalized) return '请输入一级属性名称。'
  if (normalized.length > PRIMARY_ATTRIBUTE_MAX_LENGTH) return `一级属性不能超过 ${PRIMARY_ATTRIBUTE_MAX_LENGTH} 个字符。`
  if (/[<>]/.test(normalized) || /[\u0000-\u001f\u007f]/.test(normalized)) return '一级属性包含不允许的字符。'
  return ''
}

export function getPrimaryAttributeOptions(products = [], ipsId = '') {
  const options = new Map()
  for (const product of products) {
    if (product?.ipsId !== ipsId) continue
    const value = normalizePrimaryAttribute(product.categoryName ?? product.groupName)
    if (!value) continue
    const key = value.toLocaleLowerCase()
    if (!options.has(key)) options.set(key, value)
  }
  return Array.from(options.values()).sort((left, right) => left.localeCompare(right, 'zh-CN'))
}

export function resolvePrimaryAttribute(value, products = [], ipsId = '') {
  const normalized = normalizePrimaryAttribute(value)
  const existing = getPrimaryAttributeOptions(products, ipsId).find(
    (option) => option.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
  )
  return existing ?? normalized
}

export function getProductFormErrors(form = {}) {
  const errors = {}
  const name = String(form.productName ?? form.name ?? '').trim()
  if (!name) errors.productName = '请输入产品名称'
  else if (name.length > 120) errors.productName = '产品名称不能超过120个字符'

  if (!IPS_IDS.has(String(form.ipsId ?? '').trim())) errors.ipsId = '请选择IPS大类'

  const categoryName = normalizePrimaryAttribute(form.categoryName)
  if (!categoryName) errors.categoryName = '请选择或新增一级属性'
  else {
    const categoryError = validatePrimaryAttribute(categoryName)
    if (categoryError) errors.categoryName = categoryError.replace(/。$/, '')
  }
  return errors
}

export function validateProductForm(form = {}) {
  return Object.values(getProductFormErrors(form))[0] ?? ''
}

export function getProductCreateErrorFeedback(error) {
  if (!error) return { form: '', fields: {} }
  if (error.form || error.fields) {
    return {
      form: String(error.form ?? ''),
      fields: error.fields && typeof error.fields === 'object' ? error.fields : {},
    }
  }

  const message = String(typeof error === 'string' ? error : error.message ?? error.error ?? '')
  const code = String(typeof error === 'object' ? error.code ?? '' : '')
  const status = Number(typeof error === 'object' ? error.status ?? 0 : 0)
  const fields = {}
  const details = Array.isArray(error?.details) ? error.details : []

  for (const detail of details) {
    const field = String(detail?.field ?? '')
    if (field === 'name') fields.productName = '请输入有效的产品名称'
    if (field === 'ipsId') fields.ipsId = '请选择IPS大类'
    if (field === 'category') fields.categoryName = '请选择或新增有效的一级属性'
  }

  if ((status === 409 || code.includes('CONFLICT')) && /(name|名称|同名)/i.test(message)) {
    fields.productName = '已存在同名产品，请使用其他名称'
  }

  if (Object.keys(fields).length > 0) return { form: '请检查标记的字段后重试。', fields }
  if (status === 409 || code.includes('CONFLICT')) return { form: '产品信息存在冲突，请检查后重试。', fields }
  if (status === 400 || code === 'VALIDATION_ERROR' || message.toLocaleLowerCase().includes('validation')) {
    return { form: '产品信息未通过校验，请检查后重试。', fields }
  }
  if (status === 403 || code === 'FORBIDDEN') return { form: '当前账号没有新建产品的权限。', fields }
  if (status === 0 && code === 'NETWORK_ERROR') return { form: '暂时无法连接后端服务，请稍后重试。', fields }
  return { form: '产品保存失败，请稍后重试。', fields }
}

export function mergeCreatedProduct(products = [], createdProduct) {
  if (!createdProduct?.id) return products
  return [createdProduct, ...products.filter((product) => product.id !== createdProduct.id)]
}
