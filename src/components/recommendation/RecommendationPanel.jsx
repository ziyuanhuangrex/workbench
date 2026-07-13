/**
 * ------------------------------------------------------------------
 * File Name   : RecommendationPanel.jsx
 * Module      : UI 组件
 * Description : 展示搜索结果上方的需求识别推荐摘要。
 * Responsibilities :
 *   - 显示当前关键词。
 *   - 按维度展示匹配结果统计。
 *
 * Dependencies :
 *   - React
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export default function RecommendationPanel({ query, recommendationGroups }) {
  return (
    <section className="recommendationPanel">
      <div className="recommendationHeader">
        <div>
          <p className="eyebrow">Demand Recognition</p>
          <h3>需求识别推荐</h3>
        </div>
        <span>关键词：{query.trim()}</span>
      </div>

      <div className="recommendationGrid">
        {recommendationGroups.map((group) => (
          <div key={group.label} className="recommendationGroup">
            <strong>{group.label}</strong>
            <div>
              {group.items.length > 0 ? (
                group.items.map((item) => (
                  <span key={item.name}>{item.name} · {item.count}</span>
                ))
              ) : (
                <em>暂无推荐</em>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
