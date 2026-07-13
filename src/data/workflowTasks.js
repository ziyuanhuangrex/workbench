/**
 * ------------------------------------------------------------------
 * File Name   : workflowTasks.js
 * Module      : 数据层
 * Description : 导出每个工作流阶段下的二级工作产出数据。
 * Responsibilities :
 *   - 将阶段下的工作产出展开为任务记录。
 *   - 维护工作产出与所属工作流阶段的关联。
 *   - 为筛选区和资料维护表单提供工作产出字典。
 *
 * Dependencies :
 *   - scenarioWorkflows
 *
 * Future :
 *   - 后续可支持由运营团队维护的自定义任务分类。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { commonWorkflowStages } from './scenarioWorkflows.js'

export const workflowTasks = commonWorkflowStages.flatMap((stage) =>
  stage.outputs.map((output) => ({
    id: output.id,
    workflowStageId: stage.id,
    name: output.name,
  })),
)
