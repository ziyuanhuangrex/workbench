/**
 * ------------------------------------------------------------------
 * File Name   : AIRecommendationLayer.jsx
 * Module      : UI 组件
 * Description : 展示基于本地数据生成的 AI 推荐维度。
 * Responsibilities :
 *   - 根据搜索词展示推荐场景、IPS、产品和工作流。
 *   - 提供点击推荐后一键应用筛选的入口。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function AIRecommendationLayer({ recommendation, query, onApply }) {
  const hasQuery = query.trim().length > 0

  if (!hasQuery) return null

  const recommendationItems = [
    { label: '推荐场景', value: recommendation.scene?.name },
    { label: '推荐 IPS', value: recommendation.ips?.name },
    { label: '推荐产品', value: recommendation.product?.name },
    { label: '推荐工作流', value: recommendation.workflowStage?.name },
    { label: '推荐工作产出', value: recommendation.workflowTask?.name ?? '全部' },
  ]

  return (
    <section className="aiRecommendationLayer">
      <div className="aiRecommendationHeader">
        <div>
          <p className="eyebrow">Recommendation Layer</p>
          <h2>AI 推荐</h2>
        </div>
        <span>本地数据分析 · {recommendation.matchedCount} 个相关知识包</span>
      </div>

      {recommendation.hasRecommendation ? (
        <>
          <div className="aiRecommendationChips">
            {recommendationItems.map((item) => (
              <button key={item.label} onClick={() => onApply(recommendation)}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </button>
            ))}
          </div>
          <div className="aiRecommendationReason">
            <strong>推荐理由</strong>
            <p>{recommendation.reason}</p>
          </div>
        </>
      ) : (
        <div className="aiRecommendationEmpty">{recommendation.reason}</div>
      )}
    </section>
  )
}
