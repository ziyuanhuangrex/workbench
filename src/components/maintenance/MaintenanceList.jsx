/**
 * ------------------------------------------------------------------
 * File Name   : MaintenanceList.jsx
 * Module      : UI 组件
 * Description : 展示资料维护页的知识包列表与搜索区。
 * Responsibilities :
 *   - 支持知识包搜索。
 *   - 展示知识包列表和管理、编辑、删除操作。
 *   - 提供新增知识包入口。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function MaintenanceList({
  packages,
  filteredPackages,
  packageSearch,
  onPackageSearchChange,
  onCreate,
  onOpenPackage,
  onDeletePackage,
}) {
  return (
    <section className="documentAdminList packageListOnly">
      <div className="sectionTitle compactTitle">
        <div>
          <p className="eyebrow">知识包列表</p>
          <h2>选择要维护的知识包</h2>
        </div>
        <span>{filteredPackages.length} / {packages.length} 个</span>
      </div>

      <div className="maintenanceListToolbar">
        <div className="adminProductSearchBox">
          <input
            value={packageSearch}
            onChange={(event) => onPackageSearchChange(event.target.value)}
            placeholder="搜索知识包、场景、产品、标签"
          />
        </div>
        <button type="button" className="inlineCreateButton" onClick={onCreate}>
          新增知识包
        </button>
      </div>

      <div className="adminDocumentRows packageListRows">
        {filteredPackages.map((item) => (
          <article key={item.id} className="adminDocumentRow">
            <div>
              <strong>{item.name}</strong>
              <p>{item.sceneName} / {item.productName} / {item.workflowStageName} / {item.workflowTaskName}</p>
              <div className="adminTagLine">
                <span className={`statusTag ${item.status}`}>{item.status}</span>
                <span>{item.documents.length} 个文件</span>
                {(item.tags ?? []).slice(0, 4).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>
            <div className="adminRowActions">
              <button onClick={() => onOpenPackage(item, 'files')}>管理</button>
              <button onClick={() => onOpenPackage(item, 'basic')}>编辑</button>
              <button onClick={() => onDeletePackage(item.id)}>删除</button>
            </div>
          </article>
        ))}

        {filteredPackages.length === 0 && (
          <div className="productEmpty">未找到匹配知识包，可调整关键词或新增知识包。</div>
        )}
      </div>
    </section>
  )
}
