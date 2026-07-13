/**
 * ------------------------------------------------------------------
 * File Name   : scenarioWorkflows.js
 * Module      : 数据层
 * Description : 定义场景域和通用工作流阶段及工作产出。
 * Responsibilities :
 *   - 提供场景工作流选择器所需的场景选项。
 *   - 定义三个通用工作流阶段。
 *   - 为每个工作流阶段配置对应的工作产出标签。
 *
 * Dependencies :
 *   - 无
 *
 * Future :
 *   - 后续可支持由运营后台维护的场景专属工作流配置。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const scenarioWorkflowMap = [
  {
    id: 'rd',
    name: '研发域',
    description: '面向技术验证、架构评估、开发集成与方案预研。',
  },
  {
    id: 'production',
    name: '生产域',
    description: '面向部署实施、生产运行、交付验收与稳定保障。',
  },
  {
    id: 'business',
    name: '经营域',
    description: '面向客户经营、售前支持、商机推进与商业转化。',
  },
]

export const commonWorkflowStages = [
  {
    id: 'preparation',
    name: '前期准备',
    description: '客户调研、需求分析、竞品资料与产品资料。',
    outputs: [
      { id: 'customer-research', name: '客户调研' },
      { id: 'requirement-analysis', name: '需求分析' },
      { id: 'competitor-materials', name: '竞品资料' },
      { id: 'product-materials', name: '产品资料' },
    ],
  },
  {
    id: 'solution-design',
    name: '方案设计',
    description: '解决方案、架构设计、技术白皮书与方案PPT。',
    outputs: [
      { id: 'solution-proposal', name: '解决方案' },
      { id: 'architecture-design', name: '架构设计' },
      { id: 'technical-whitepaper', name: '技术白皮书' },
      { id: 'solution-ppt', name: '方案PPT' },
    ],
  },
  {
    id: 'bid-delivery',
    name: '投标交付',
    description: '标书材料、报价材料、交付清单与验收材料。',
    outputs: [
      { id: 'bid-docs', name: '标书材料' },
      { id: 'quotation-materials', name: '报价材料' },
      { id: 'delivery-checklist', name: '交付清单' },
      { id: 'acceptance-materials', name: '验收材料' },
    ],
  },
]
