/**
 * ------------------------------------------------------------------
 * File Name   : pathUtils.js
 * Module      : 工具层
 * Description : 提供工作台当前筛选路径的格式化能力。
 * Responsibilities :
 *   - 拼接场景、工作流阶段和工作产出名称。
 *   - 为筛选摘要和结果面板提供统一路径文案。
 *
 * Dependencies :
 *   - 无
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export function formatCurrentPath(scene, workflowStage, workflowTask) {
  return [scene?.name, workflowStage?.name, workflowTask?.name]
    .filter(Boolean)
    .join(' / ') || '全部'
}
