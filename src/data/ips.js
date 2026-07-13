/**
 * ------------------------------------------------------------------
 * File Name   : ips.js
 * Module      : 数据层
 * Description : 定义产品维度中的 IPS 能力大类。
 * Responsibilities :
 *   - 提供 IaaS、PaaS、SaaS 字典记录。
 *   - 为搜索和推荐提供 IPS 描述信息。
 *
 * Dependencies :
 *   - 无
 *
 * Future :
 *   - 后续可与内部产品架构或产品组合系统同步。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const ipsList = [
  {
    id: 'iaas',
    name: 'IaaS',
    description: '计算、存储、网络、安全与基础云资源能力。',
  },
  {
    id: 'paas',
    name: 'PaaS',
    description: 'AI平台、大模型平台、数据平台与开发集成能力。',
  },
  {
    id: 'saas',
    name: 'SaaS',
    description: '面向业务场景的智能应用、行业方案与标准化产品。',
  },
]
