/**
 * ------------------------------------------------------------------
 * File Name   : documentTypes.js
 * Module      : 数据层
 * Description : 提供 documentType 到工作流阶段的兼容映射。
 * Responsibilities :
 *   - 为旧版服务契约暴露工作流阶段选项。
 *   - 保持工作流阶段 id 与工作流阶段 id 一致。
 *
 * Dependencies :
 *   - workflowStages
 *
 * Future :
 *   - 后续如有需要，可扩展为独立的工作产出体系。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import { workflowStages } from './workflowStages.js'

export const documentTypes = workflowStages
