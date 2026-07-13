/**
 * ------------------------------------------------------------------
 * File Name   : scenes.js
 * Module      : 数据层
 * Description : 从场景工作流配置中导出标准化场景数据。
 * Responsibilities :
 *   - 提取场景 id、名称和描述。
 *   - 保证场景字典与工作流配置保持一致。
 *
 * Dependencies :
 *   - scenarioWorkflows
 *
 * Future :
 *   - 后续可替换为内网 API 下发的场景元数据。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { scenarioWorkflowMap } from './scenarioWorkflows.js'

export const scenes = scenarioWorkflowMap.map(({ id, name, description }) => ({
  id,
  name,
  description,
}))
