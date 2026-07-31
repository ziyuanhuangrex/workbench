import { useEffect, useRef, useState } from 'react'
import { operationAuditService } from '../../services/operationAuditService.js'
import { getOperationAuditErrorMessage } from './operationAuditViewModel.js'
import OperationAuditDetailDialog from './OperationAuditDetailDialog.jsx'
import { canGoToNextAuditPage, canGoToPreviousAuditPage, createOperationAuditLoadingState, getOperationAuditPaginationLabel } from './operationAuditPaginationModel.js'
import { downloadBlobResponse } from '../../utils/documentViewUtils.js'

const ACTIONS = [
  ['knowledge-package:create', '创建知识包'], ['knowledge-package:update', '更新知识包'],
  ['knowledge-package:delete', '删除知识包'], ['package-file:bind', '绑定文件'],
  ['knowledge-package:demo-reset', '恢复演示知识包'],
  ['operation-audit:export', '导出操作日志'],
  ['package-file:unbind', '解绑文件'], ['file-version:set-current', '设置当前版本'],
  ['file-version:upload', '上传新版本'],
]
const RESOURCE_TYPES = [['knowledge-package', '知识包'], ['package-file', '知识包文件'], ['file-asset', '文件'], ['file-version', '文件版本'], ['operation-audit', '操作日志']]

export default function OperationAuditPanel({ service = operationAuditService, canReadDetail = true, sessionIdentity = '' }) {
  const [page, setPage] = useState(1)
  const [action, setAction] = useState('')
  const [resourceType, setResourceType] = useState('')
  const [state, setState] = useState({ loading: true, error: '', items: [], pagination: { totalPages: 0 } })
  const [selectedItem, setSelectedItem] = useState(null)
  const [exportState, setExportState] = useState({ loading: false, error: '' })
  const requestSequence = useRef(0)

  useEffect(() => {
    setSelectedItem(null)
    setExportState({ loading: false, error: '' })
  }, [sessionIdentity, canReadDetail])

  async function exportCurrentResults() {
    if (exportState.loading || !canReadDetail) return
    setExportState({ loading: true, error: '' })
    try {
      const response = await service.exportCsv({ action, resourceType })
      if (!downloadBlobResponse(response, 'operation-audits.csv')) throw new Error('操作日志导出失败')
      setExportState({ loading: false, error: '' })
    } catch (error) {
      setExportState({ loading: false, error: getOperationAuditErrorMessage(error) })
    }
  }

  useEffect(() => {
    const requestId = ++requestSequence.current
    if (!service.isSupported()) {
      setState({ loading: false, error: '', items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 } })
      return
    }
    setState(createOperationAuditLoadingState(page))
    service.list({ page, pageSize: 20, action, resourceType })
      .then((result) => requestId === requestSequence.current && setState({ loading: false, error: '', items: result.items ?? [], pagination: result.pagination ?? { page, pageSize: 20, total: 0, totalPages: 0 } }))
      .catch((error) => requestId === requestSequence.current && setState({ loading: false, error: getOperationAuditErrorMessage(error), items: [], pagination: { page, pageSize: 20, total: 0, totalPages: 0 } }))
    return () => {
      if (requestId === requestSequence.current) requestSequence.current += 1
    }
  }, [service, page, action, resourceType])

  if (!service.isSupported()) return <div className="productEmpty">本地模式不提供服务器操作审计</div>

  return (
    <section className="documentAdminList operationAuditPanel">
      <div className="sectionTitle compactTitle"><div><p className="eyebrow">操作日志</p><h2>核心管理操作审计</h2></div></div>
      <div className="operationAuditToolbar">
        <div className="operationAuditFilters">
          <select aria-label="操作类型" value={action} onChange={(event) => { setAction(event.target.value); setPage(1) }}>
            <option value="">全部操作</option>{ACTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select aria-label="资源类型" value={resourceType} onChange={(event) => { setResourceType(event.target.value); setPage(1) }}>
            <option value="">全部资源</option>{RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {canReadDetail && <button type="button" className="operationAuditOutlineButton operationAuditExportButton" disabled={exportState.loading || state.loading || state.items.length === 0} onClick={exportCurrentResults}>{exportState.loading ? '正在导出……' : '导出当前结果'}</button>}
      </div>
      <div className="operationAuditResults">
        {exportState.error && <div className="errorNotice">{exportState.error}</div>}
        {state.loading && <div className="productEmpty">正在加载操作日志……</div>}
        {state.error && <div className="errorNotice">{state.error}</div>}
        {!state.loading && !state.error && state.items.length === 0 && <div className="productEmpty">暂无操作日志。</div>}
        {!state.loading && !state.error && state.items.map((item) => (
          <article key={item.id} className="adminDocumentRow">
            <div><strong>{item.summary}</strong><p>{new Date(item.createdAt).toLocaleString()} · {item.actorUser?.displayName || item.actorUser?.username || '已删除用户'}</p></div>
            <div className="adminRowActions operationAuditRowActions">
              <span className={`statusTag ${item.result}`}>{item.result === 'success' ? '成功' : '失败'}</span>
              {canReadDetail && <button type="button" className="operationAuditOutlineButton" onClick={() => setSelectedItem(item)}>查看详情</button>}
            </div>
          </article>
        ))}
      </div>
      <div className="adminRowActions operationAuditPagination">
        <button disabled={!canGoToPreviousAuditPage({ page, loading: state.loading })} onClick={() => setPage((value) => value - 1)}>上一页</button>
        <span>{getOperationAuditPaginationLabel(page, state.pagination.totalPages)}</span>
        <button disabled={!canGoToNextAuditPage({ page, totalPages: state.pagination.totalPages, itemCount: state.items.length, loading: state.loading })} onClick={() => setPage((value) => value + 1)}>下一页</button>
      </div>
      {canReadDetail && <OperationAuditDetailDialog item={selectedItem} onClose={() => setSelectedItem(null)} />}
    </section>
  )
}
