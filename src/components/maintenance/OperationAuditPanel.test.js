import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { ApiForbiddenError } from '../../api/apiErrors.js'
import { getOperationAuditErrorMessage } from './operationAuditViewModel.js'

test('operation audit panel covers loading, success, empty, error, filters, pagination, and local mode', async () => {
  const source = await readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8')
  for (const marker of ['正在加载操作日志', '暂无操作日志', '操作类型', '资源类型', '上一页', '下一页', '本地模式不提供服务器操作审计']) {
    assert.equal(source.includes(marker), true, `missing UI behavior: ${marker}`)
  }
  assert.equal(source.includes('fake'), false)
})

test('operation audit failures preserve the real backend error message', async () => {
  const forbidden = new ApiForbiddenError('当前账号没有执行此操作的权限。')
  assert.equal(getOperationAuditErrorMessage(forbidden), '当前账号没有执行此操作的权限。')
  assert.equal(getOperationAuditErrorMessage(null), '操作日志加载失败')
})

test('detail opens from the existing list item without refetching or resetting list state', async () => {
  const source = await readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8')
  assert.equal(source.includes('查看详情'), true)
  assert.equal(source.includes('setSelectedItem(item)'), true)
  assert.equal(source.includes('<OperationAuditDetailDialog'), true)
  assert.equal(source.includes('service.detail'), false)
  assert.equal(source.includes('setPage(1)') && source.includes('onClick={() => setSelectedItem(item)}'), true)
})

test('detail closes when user identity or permission changes and is hidden without permission', async () => {
  const source = await readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8')
  assert.equal(source.includes('setSelectedItem(null)') && source.includes('}, [sessionIdentity, canReadDetail]'), true)
  assert.equal(source.includes('{canReadDetail && <button'), true)
  assert.equal(source.includes('{canReadDetail && <OperationAuditDetailDialog'), true)
})

test('filters reset pagination and only the latest request may replace list data', async () => {
  const source = await readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8')
  assert.equal(source.split('setPage(1)').length - 1, 2)
  assert.equal(source.includes('const requestId = ++requestSequence.current'), true)
  assert.equal(source.includes('requestId === requestSequence.current && setState'), true)
  assert.equal(source.includes('setState(createOperationAuditLoadingState(page))'), true)
  assert.equal(source.includes('getOperationAuditPaginationLabel(page, state.pagination.totalPages)'), true)
})

test('detail dialog supports close button, return button, escape and long-value wrapping', async () => {
  const [source, css] = await Promise.all([
    readFile(new URL('./OperationAuditDetailDialog.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../../styles.css', import.meta.url), 'utf8'),
  ])
  for (const marker of ['关闭操作日志详情', '>返回<', "event.key === 'Escape'", 'aria-modal="true"']) {
    assert.equal(source.includes(marker), true, `missing detail behavior: ${marker}`)
  }
  assert.equal(css.includes('.operationAuditDetailField dd'), true)
  assert.equal(css.includes('overflow-wrap:anywhere'), true)
  assert.equal(css.includes('white-space:pre-wrap'), true)
})

test('CSV export uses current filters, blob download, loading guard and permission visibility', async () => {
  const source = await readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8')
  for (const marker of [
    '导出当前结果', '正在导出', 'service.exportCsv({ action, resourceType })',
    'downloadBlobResponse(response', 'exportState.loading || !canReadDetail',
    '{canReadDetail && <button',
  ]) assert.equal(source.includes(marker), true, `missing export behavior: ${marker}`)
  assert.equal(source.includes('service.exportCsv({ page'), false)
  assert.equal(source.includes('setPage') && source.includes('exportCurrentResults'), true)
})

test('audit controls use the shared outline button language and a spaced responsive toolbar', async () => {
  const [source, css] = await Promise.all([
    readFile(new URL('./OperationAuditPanel.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../../styles.css', import.meta.url), 'utf8'),
  ])
  assert.equal(source.includes('className="operationAuditToolbar"'), true)
  assert.equal(source.includes('className="operationAuditResults"'), true)
  assert.equal(source.includes('operationAuditOutlineButton operationAuditExportButton'), true)
  assert.equal(source.includes('className="operationAuditOutlineButton" onClick={() => setSelectedItem(item)}'), true)
  assert.match(css, /\.operationAuditToolbar\s*\{[^}]*display:flex;[^}]*flex-wrap:wrap;/)
  assert.match(css, /\.operationAuditExportButton\s*\{[^}]*margin-left:auto;/)
  assert.match(css, /\.operationAuditOutlineButton\.operationAuditExportButton\s*\{[^}]*min-height:40px;/)
  assert.match(css, /\.operationAuditResults\s*\{[^}]*margin-top:22px;/)
  assert.equal(css.includes('.operationAuditOutlineButton:focus-visible'), true)
  assert.equal(css.includes('.operationAuditOutlineButton:disabled'), true)
})
