/**
 * ------------------------------------------------------------------
 * File Name   : workflowStages.js
 * Module      : 数据层
 * Description : 导出一级工作流阶段数据，供筛选和表单使用。
 * Responsibilities :
 *   - 提取工作流阶段 id、名称和描述。
 *   - 为知识包和文件资料提供稳定的阶段字典。
 *
 * Dependencies :
 *   - scenarioWorkflows
 *
 * Future :
 *   - 后续可支持按业务域配置版本化工作流阶段。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { commonWorkflowStages } from './scenarioWorkflows.js'

export const workflowStages = commonWorkflowStages.map(({ id, name, description }) => ({
  id,
  name,
  description,
}))
