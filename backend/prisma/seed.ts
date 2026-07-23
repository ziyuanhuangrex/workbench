import { Prisma, PrismaClient } from '@prisma/client'
import { PERMISSION_DEFINITIONS } from '../src/modules/authorization/permission-catalog'
import { DEVELOPMENT_USER_SEEDS, ROLE_SEED_DEFINITIONS } from '../src/modules/authorization/role-permission-matrix'

const SYSTEM_ACTOR = 'system-seed'
const BUSINESS_DEMO_ACTOR = 'seed-business-demo'

type SeedAction = 'existing' | 'created' | 'restored'

export interface EntitySeedStats {
  existing: number
  created: number
  restored: number
}

function createEntitySeedStats(): EntitySeedStats {
  return {
    existing: 0,
    created: 0,
    restored: 0,
  }
}

function recordSeedAction(stats: EntitySeedStats, action: SeedAction): void {
  stats[action] += 1
}

interface SeedSummary {
  permissions: number
  roles: number
  rolePermissionsCreated: number
  rolePermissionsRestored: number
  users: number
  userRolesCreated: number
  userRolesRestored: number
}

export interface BusinessDemoSeedSummary {
  businessScenes: EntitySeedStats
  businessStages: EntitySeedStats
  products: EntitySeedStats
  materialTypes: EntitySeedStats
  knowledgePackages: EntitySeedStats
  fileAssets: EntitySeedStats
  fileVersions: EntitySeedStats
  packageFiles: EntitySeedStats
}

export const BUSINESS_DEMO_SCENES = [
  {
    code: 'research',
    name: '研发域',
    description: '面向技术预研、方案设计和产品能力沉淀的演示场景。',
    sortOrder: 10,
  },
  {
    code: 'production',
    name: '生产域',
    description: '面向制造产线、质检巡检和生产运营的演示场景。',
    sortOrder: 20,
  },
  {
    code: 'operation',
    name: '经营域',
    description: '面向客户经营、商机推进和管理复盘的演示场景。',
    sortOrder: 30,
  },
] as const

export const BUSINESS_DEMO_STAGES = [
  {
    code: 'preparation',
    name: '前期准备',
    description: '客户调研、需求分析、产品资料和竞品材料准备。',
    sortOrder: 10,
  },
  {
    code: 'solution-design',
    name: '方案设计',
    description: '解决方案、架构设计、方案 PPT 和技术材料组织。',
    sortOrder: 20,
  },
  {
    code: 'bidding-delivery',
    name: '投标交付',
    description: '投标材料、报价说明、交付清单和验收材料准备。',
    sortOrder: 30,
  },
] as const

export const BUSINESS_DEMO_PRODUCTS = [
  {
    code: 'basic-cloud',
    name: '基础云',
    category: '云计算-企服',
    description: '面向制造客户基础云资源、云托管和 IDC 场景的演示产品。',
    sortOrder: 10,
  },
  {
    code: 'gpu-cloud-server',
    name: 'GPU 云服务器',
    category: '云计算-企服',
    description: '面向大模型训练推理和视觉质检的 GPU 算力产品。',
    sortOrder: 20,
  },
  {
    code: 'qianfan-llm-platform',
    name: '千帆大模型平台',
    category: 'AI引擎-大模型',
    description: '面向制造业知识问答、应用构建和大模型服务的平台产品。',
    sortOrder: 30,
  },
  {
    code: 'vision-quality-inspection',
    name: '视觉质检',
    category: '智能应用',
    description: '面向产线巡检、缺陷识别和视觉智能体的演示产品。',
    sortOrder: 40,
  },
  {
    code: 'bcc',
    name: 'BCC',
    category: '云计算-企服',
    description: '面向客户常见问题和计算资源售前说明的演示产品。',
    sortOrder: 50,
  },
] as const

export const BUSINESS_DEMO_MATERIAL_TYPES = [
  {
    code: 'customer-research',
    name: '客户调研',
    description: '客户访谈、现状梳理和需求调研材料。',
    sortOrder: 10,
  },
  {
    code: 'requirement-analysis',
    name: '需求分析',
    description: '客户需求拆解、痛点分析和技术预研材料。',
    sortOrder: 20,
  },
  {
    code: 'solution',
    name: '解决方案',
    description: '方案正文、架构设计和技术白皮书类材料。',
    sortOrder: 30,
  },
  {
    code: 'solution-ppt',
    name: '方案 PPT',
    description: '客户汇报、售前宣讲和方案讲解 PPT。',
    sortOrder: 40,
  },
  {
    code: 'product-material',
    name: '产品资料',
    description: '产品介绍、规格说明和常见问题资料。',
    sortOrder: 50,
  },
  {
    code: 'bidding-material',
    name: '投标材料',
    description: '标书模板、报价材料和投标交付资料。',
    sortOrder: 60,
  },
] as const

export const BUSINESS_DEMO_KNOWLEDGE_PACKAGES = [
  {
    code: 'manufacturing-basic-cloud-research',
    name: '制造客户基础云调研材料包',
    description: '用于制造客户基础云资源现状调研和上云需求梳理。',
    owner: '制造解决方案组',
    status: 'ACTIVE',
    sortOrder: 10,
    businessSceneCode: 'research',
    businessStageCode: 'preparation',
    productCode: 'basic-cloud',
    materialTypeCode: 'customer-research',
  },
  {
    code: 'vision-inspection-gpu-solution',
    name: '视觉质检 GPU 算力套餐方案',
    description: '用于视觉质检场景的 GPU 云服务器算力选型和方案设计。',
    owner: '制造解决方案组',
    status: 'ACTIVE',
    sortOrder: 20,
    businessSceneCode: 'production',
    businessStageCode: 'solution-design',
    productCode: 'gpu-cloud-server',
    materialTypeCode: 'solution',
  },
  {
    code: 'production-inspection-gpu-spec',
    name: '产线巡检 GPU 加速卡规格速查',
    description: '用于产线巡检项目快速核对 GPU 加速卡规格和适配建议。',
    owner: '制造解决方案组',
    status: 'ACTIVE',
    sortOrder: 30,
    businessSceneCode: 'production',
    businessStageCode: 'preparation',
    productCode: 'vision-quality-inspection',
    materialTypeCode: 'product-material',
  },
  {
    code: 'qianfan-manufacturing-solution',
    name: '千帆大模型平台制造业方案包',
    description: '用于制造业知识问答、质检分析和智能应用构建的千帆方案材料。',
    owner: '制造解决方案组',
    status: 'ACTIVE',
    sortOrder: 40,
    businessSceneCode: 'research',
    businessStageCode: 'solution-design',
    productCode: 'qianfan-llm-platform',
    materialTypeCode: 'solution-ppt',
  },
  {
    code: 'bcc-customer-faq-package',
    name: 'BCC 客户常见问题材料包',
    description: '用于经营域客户沟通中的 BCC 常见问题、规格和报价说明。',
    owner: '制造解决方案组',
    status: 'ACTIVE',
    sortOrder: 50,
    businessSceneCode: 'operation',
    businessStageCode: 'bidding-delivery',
    productCode: 'bcc',
    materialTypeCode: 'bidding-material',
  },
] as const

export const BUSINESS_DEMO_FILE_ASSETS = [
  {
    key: 'basic-cloud-research-template',
    name: '制造客户基础云调研模板',
    originalFilename: '制造客户基础云调研模板.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 524288,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/basic-cloud-research-template-v1.pdf',
    checksum: 'demo-basic-cloud-research-template',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的基础云客户调研模板元数据。',
  },
  {
    key: 'basic-cloud-research-checklist',
    name: '基础云客户需求访谈清单',
    originalFilename: '基础云客户需求访谈清单.docx',
    extension: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: 262144,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/basic-cloud-research-checklist-v1.docx',
    checksum: 'demo-basic-cloud-research-checklist',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的基础云访谈清单元数据。',
  },
  {
    key: 'vision-gpu-solution-ppt',
    name: '视觉质检 GPU 算力方案 PPT',
    originalFilename: '视觉质检GPU算力方案.pptx',
    extension: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: 1572864,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/vision-gpu-solution-v1.pptx',
    checksum: 'demo-vision-gpu-solution-ppt',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的视觉质检 GPU 方案 PPT 元数据。',
  },
  {
    key: 'gpu-package-budget-list',
    name: 'GPU 云服务器套餐预算清单',
    originalFilename: 'GPU云服务器套餐预算清单.xlsx',
    extension: 'xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    size: 393216,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/gpu-package-budget-list-v1.xlsx',
    checksum: 'demo-gpu-package-budget-list',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的 GPU 套餐预算清单元数据。',
  },
  {
    key: 'gpu-accelerator-spec',
    name: 'GPU 加速卡规格速查表',
    originalFilename: 'GPU加速卡规格速查表.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 786432,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/gpu-accelerator-spec-v1.pdf',
    checksum: 'demo-gpu-accelerator-spec',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的 GPU 加速卡规格元数据。',
  },
  {
    key: 'qianfan-manufacturing-solution',
    name: '千帆制造业解决方案材料',
    originalFilename: '千帆制造业解决方案材料.pptx',
    extension: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: 1835008,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/qianfan-manufacturing-solution-v1.pptx',
    checksum: 'demo-qianfan-manufacturing-solution',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的千帆制造业方案材料元数据。',
  },
  {
    key: 'qianfan-appbuilder-case',
    name: '千帆 AppBuilder 制造案例说明',
    originalFilename: '千帆AppBuilder制造案例说明.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 655360,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/qianfan-appbuilder-case-v1.pdf',
    checksum: 'demo-qianfan-appbuilder-case',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的千帆 AppBuilder 制造案例元数据。',
  },
  {
    key: 'bcc-customer-faq',
    name: 'BCC 客户常见问题清单',
    originalFilename: 'BCC客户常见问题清单.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: 327680,
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/bcc-customer-faq-v1.pdf',
    checksum: 'demo-bcc-customer-faq',
    status: 'ACTIVE',
    owner: '制造解决方案组',
    description: '仅用于本地演示的 BCC 常见问题元数据。',
  },
] as const

export const BUSINESS_DEMO_FILE_VERSIONS = [
  {
    fileAssetKey: 'basic-cloud-research-template',
    versionNumber: 1,
    originalFilename: '制造客户基础云调研模板.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: BigInt(524288),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/basic-cloud-research-template-v1.pdf',
    checksum: 'demo-basic-cloud-research-template-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'basic-cloud-research-checklist',
    versionNumber: 1,
    originalFilename: '基础云客户需求访谈清单.docx',
    extension: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: BigInt(262144),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/basic-cloud-research-checklist-v1.docx',
    checksum: 'demo-basic-cloud-research-checklist-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'vision-gpu-solution-ppt',
    versionNumber: 1,
    originalFilename: '视觉质检GPU算力方案.pptx',
    extension: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: BigInt(1048576),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/vision-gpu-solution-v1-history.pptx',
    checksum: 'demo-vision-gpu-solution-ppt-v1',
    changeLog: '历史演示版本。',
    isCurrent: false,
  },
  {
    fileAssetKey: 'vision-gpu-solution-ppt',
    versionNumber: 2,
    originalFilename: '视觉质检GPU算力方案.pptx',
    extension: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: BigInt(1572864),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/vision-gpu-solution-v2.pptx',
    checksum: 'demo-vision-gpu-solution-ppt-v2',
    changeLog: '补充制造质检场景页。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'gpu-package-budget-list',
    versionNumber: 1,
    originalFilename: 'GPU云服务器套餐预算清单.xlsx',
    extension: 'xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    size: BigInt(393216),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/gpu-package-budget-list-v1.xlsx',
    checksum: 'demo-gpu-package-budget-list-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'gpu-accelerator-spec',
    versionNumber: 1,
    originalFilename: 'GPU加速卡规格速查表.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: BigInt(786432),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/gpu-accelerator-spec-v1.pdf',
    checksum: 'demo-gpu-accelerator-spec-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'qianfan-manufacturing-solution',
    versionNumber: 1,
    originalFilename: '千帆制造业解决方案材料.pptx',
    extension: 'pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    size: BigInt(1835008),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/qianfan-manufacturing-solution-v1.pptx',
    checksum: 'demo-qianfan-manufacturing-solution-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'qianfan-appbuilder-case',
    versionNumber: 1,
    originalFilename: '千帆AppBuilder制造案例说明.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: BigInt(655360),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/qianfan-appbuilder-case-v1.pdf',
    checksum: 'demo-qianfan-appbuilder-case-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
  {
    fileAssetKey: 'bcc-customer-faq',
    versionNumber: 1,
    originalFilename: 'BCC客户常见问题清单.pdf',
    extension: 'pdf',
    mimeType: 'application/pdf',
    size: BigInt(327680),
    storageType: 'DEMO_METADATA',
    storageKey: 'demo/business/bcc-customer-faq-v1.pdf',
    checksum: 'demo-bcc-customer-faq-v1',
    changeLog: '初始化演示版本。',
    isCurrent: true,
  },
] as const

export const BUSINESS_DEMO_PACKAGE_FILES = [
  {
    knowledgePackageCode: 'manufacturing-basic-cloud-research',
    fileAssetKey: 'basic-cloud-research-template',
    displayName: '基础云调研模板',
    sortOrder: 10,
    isRequired: true,
    note: '客户初访前建议必读。',
  },
  {
    knowledgePackageCode: 'manufacturing-basic-cloud-research',
    fileAssetKey: 'basic-cloud-research-checklist',
    displayName: '需求访谈清单',
    sortOrder: 20,
    isRequired: false,
    note: '用于补充访谈问题。',
  },
  {
    knowledgePackageCode: 'vision-inspection-gpu-solution',
    fileAssetKey: 'vision-gpu-solution-ppt',
    displayName: '视觉质检 GPU 方案 PPT',
    sortOrder: 10,
    isRequired: true,
    note: '客户方案汇报主材料。',
  },
  {
    knowledgePackageCode: 'vision-inspection-gpu-solution',
    fileAssetKey: 'gpu-package-budget-list',
    displayName: 'GPU 套餐预算清单',
    sortOrder: 20,
    isRequired: true,
    note: '用于预算测算。',
  },
  {
    knowledgePackageCode: 'production-inspection-gpu-spec',
    fileAssetKey: 'gpu-accelerator-spec',
    displayName: 'GPU 加速卡规格速查',
    sortOrder: 10,
    isRequired: true,
    note: '产线巡检选型参考。',
  },
  {
    knowledgePackageCode: 'qianfan-manufacturing-solution',
    fileAssetKey: 'qianfan-manufacturing-solution',
    displayName: '千帆制造业方案材料',
    sortOrder: 10,
    isRequired: true,
    note: '客户讲解主材料。',
  },
  {
    knowledgePackageCode: 'qianfan-manufacturing-solution',
    fileAssetKey: 'qianfan-appbuilder-case',
    displayName: 'AppBuilder 制造案例',
    sortOrder: 20,
    isRequired: false,
    note: '用于案例说明。',
  },
  {
    knowledgePackageCode: 'bcc-customer-faq-package',
    fileAssetKey: 'bcc-customer-faq',
    displayName: 'BCC 客户 FAQ',
    sortOrder: 10,
    isRequired: true,
    note: '经营域客户答疑使用。',
  },
] as const

export async function seedAuthorizationData(client: PrismaClient): Promise<SeedSummary> {
  const summary: SeedSummary = {
    permissions: 0,
    roles: 0,
    rolePermissionsCreated: 0,
    rolePermissionsRestored: 0,
    users: 0,
    userRolesCreated: 0,
    userRolesRestored: 0,
  }

  await client.$transaction(async (transactionClient) => {
    for (const definition of PERMISSION_DEFINITIONS) {
      await transactionClient.permission.upsert({
        where: {
          code: definition.code,
        },
        update: {
          name: definition.name,
          description: definition.description,
          module: definition.module,
          action: definition.action,
          scope: 'GLOBAL',
          permissionType: 'API',
          isSystem: true,
          isEnabled: true,
          sortOrder: definition.sortOrder,
          deletedAt: null,
        },
        create: {
          code: definition.code,
          name: definition.name,
          description: definition.description,
          module: definition.module,
          action: definition.action,
          scope: 'GLOBAL',
          permissionType: 'API',
          isSystem: true,
          isEnabled: true,
          sortOrder: definition.sortOrder,
        },
      })
      summary.permissions += 1
    }

    for (const role of ROLE_SEED_DEFINITIONS) {
      await transactionClient.role.upsert({
        where: {
          code: role.code,
        },
        update: {
          name: role.name,
          description: role.description,
          roleType: role.roleType,
          isSystem: role.isSystem,
          isEnabled: true,
          sortOrder: role.sortOrder,
          deletedAt: null,
        },
        create: {
          code: role.code,
          name: role.name,
          description: role.description,
          roleType: role.roleType,
          isSystem: role.isSystem,
          isEnabled: true,
          sortOrder: role.sortOrder,
        },
      })
      summary.roles += 1
    }

    const permissions = await transactionClient.permission.findMany({
      where: {
        code: {
          in: PERMISSION_DEFINITIONS.map((definition) => definition.code),
        },
      },
      select: {
        id: true,
        code: true,
      },
    })
    const permissionByCode = new Map(permissions.map((permission) => [permission.code, permission]))

    const roles = await transactionClient.role.findMany({
      where: {
        code: {
          in: ROLE_SEED_DEFINITIONS.map((role) => role.code),
        },
      },
      select: {
        id: true,
        code: true,
      },
    })
    const roleByCode = new Map(roles.map((role) => [role.code, role]))

    for (const role of ROLE_SEED_DEFINITIONS) {
      const roleRecord = roleByCode.get(role.code)

      if (!roleRecord) {
        throw new Error(`Missing seeded role: ${role.code}`)
      }

      for (const permissionCode of role.permissionCodes) {
        const permission = permissionByCode.get(permissionCode)

        if (!permission) {
          throw new Error(`Missing seeded permission: ${permissionCode}`)
        }

        const result = await upsertRolePermission(transactionClient, {
          roleId: roleRecord.id,
          permissionId: permission.id,
          note: `Seeded permission ${permissionCode} for ${role.code}`,
        })

        if (result === 'created') {
          summary.rolePermissionsCreated += 1
        }
        if (result === 'restored') {
          summary.rolePermissionsRestored += 1
        }
      }
    }

    for (const user of DEVELOPMENT_USER_SEEDS) {
      await transactionClient.user.upsert({
        where: {
          username: user.username,
        },
        update: {
          displayName: user.displayName,
          userType: user.userType,
          status: user.status,
          isSystem: true,
          deletedAt: null,
        },
        create: {
          username: user.username,
          displayName: user.displayName,
          userType: user.userType,
          status: user.status,
          isSystem: true,
        },
      })
      summary.users += 1
    }

    const users = await transactionClient.user.findMany({
      where: {
        username: {
          in: DEVELOPMENT_USER_SEEDS.map((user) => user.username),
        },
      },
      select: {
        id: true,
        username: true,
      },
    })
    const userByUsername = new Map(users.map((user) => [user.username, user]))

    for (const user of DEVELOPMENT_USER_SEEDS) {
      const userRecord = userByUsername.get(user.username)

      if (!userRecord) {
        throw new Error(`Missing seeded user: ${user.username}`)
      }

      for (const roleCode of user.roleCodes) {
        const role = roleByCode.get(roleCode)

        if (!role) {
          throw new Error(`Missing seeded role for user ${user.username}: ${roleCode}`)
        }

        const result = await upsertUserRole(transactionClient, {
          userId: userRecord.id,
          roleId: role.id,
          note: `Seeded role ${roleCode} for ${user.username}`,
        })

        if (result === 'created') {
          summary.userRolesCreated += 1
        }
        if (result === 'restored') {
          summary.userRolesRestored += 1
        }
      }
    }
  })

  return summary
}

export async function seedBusinessDemoData(client: PrismaClient): Promise<BusinessDemoSeedSummary> {
  const summary: BusinessDemoSeedSummary = {
    businessScenes: createEntitySeedStats(),
    businessStages: createEntitySeedStats(),
    products: createEntitySeedStats(),
    materialTypes: createEntitySeedStats(),
    knowledgePackages: createEntitySeedStats(),
    fileAssets: createEntitySeedStats(),
    fileVersions: createEntitySeedStats(),
    packageFiles: createEntitySeedStats(),
  }

  await client.$transaction(async (transactionClient) => {
    for (const scene of BUSINESS_DEMO_SCENES) {
      recordSeedAction(summary.businessScenes, await upsertBusinessScene(transactionClient, scene))
    }

    for (const stage of BUSINESS_DEMO_STAGES) {
      recordSeedAction(summary.businessStages, await upsertBusinessStage(transactionClient, stage))
    }

    for (const product of BUSINESS_DEMO_PRODUCTS) {
      recordSeedAction(summary.products, await upsertProduct(transactionClient, product))
    }

    for (const materialType of BUSINESS_DEMO_MATERIAL_TYPES) {
      recordSeedAction(summary.materialTypes, await upsertMaterialType(transactionClient, materialType))
    }

    const businessSceneByCode = await getBusinessSceneIdByCode(transactionClient)
    const businessStageByCode = await getBusinessStageIdByCode(transactionClient)
    const productByCode = await getProductIdByCode(transactionClient)
    const materialTypeByCode = await getMaterialTypeIdByCode(transactionClient)

    for (const knowledgePackage of BUSINESS_DEMO_KNOWLEDGE_PACKAGES) {
      recordSeedAction(
        summary.knowledgePackages,
        await upsertKnowledgePackage(transactionClient, knowledgePackage, {
          businessSceneId: getRequiredId(businessSceneByCode, knowledgePackage.businessSceneCode, 'BusinessScene'),
          businessStageId: getRequiredId(businessStageByCode, knowledgePackage.businessStageCode, 'BusinessStage'),
          productId: getRequiredId(productByCode, knowledgePackage.productCode, 'Product'),
          materialTypeId: getRequiredId(materialTypeByCode, knowledgePackage.materialTypeCode, 'MaterialType'),
        }),
      )
    }

    for (const fileAsset of BUSINESS_DEMO_FILE_ASSETS) {
      recordSeedAction(summary.fileAssets, await upsertFileAsset(transactionClient, fileAsset))
    }

    const fileAssetByKey = await getFileAssetIdBySeedKey(transactionClient)

    for (const fileVersion of BUSINESS_DEMO_FILE_VERSIONS) {
      recordSeedAction(
        summary.fileVersions,
        await upsertFileVersion(
          transactionClient,
          fileVersion,
          getRequiredId(fileAssetByKey, fileVersion.fileAssetKey, 'FileAsset'),
        ),
      )
    }

    const knowledgePackageByCode = await getKnowledgePackageIdByCode(transactionClient)

    for (const packageFile of BUSINESS_DEMO_PACKAGE_FILES) {
      recordSeedAction(
        summary.packageFiles,
        await upsertPackageFile(transactionClient, packageFile, {
          knowledgePackageId: getRequiredId(knowledgePackageByCode, packageFile.knowledgePackageCode, 'KnowledgePackage'),
          fileAssetId: getRequiredId(fileAssetByKey, packageFile.fileAssetKey, 'FileAsset'),
        }),
      )
    }
  })

  return summary
}

async function upsertRolePermission(
  client: Prisma.TransactionClient,
  params: {
    roleId: string
    permissionId: string
    note: string
  },
): Promise<'existing' | 'created' | 'restored'> {
  const existing = await client.rolePermission.findFirst({
    where: {
      roleId: params.roleId,
      permissionId: params.permissionId,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.rolePermission.update({
      where: {
        id: existing.id,
      },
      data: {
        grantedBy: SYSTEM_ACTOR,
        note: params.note,
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
    })

    return 'restored'
  }

  await client.rolePermission.create({
    data: {
      roleId: params.roleId,
      permissionId: params.permissionId,
      grantedBy: SYSTEM_ACTOR,
      note: params.note,
    },
  })

  return 'created'
}

async function upsertUserRole(
  client: Prisma.TransactionClient,
  params: {
    userId: string
    roleId: string
    note: string
  },
): Promise<'existing' | 'created' | 'restored'> {
  const existing = await client.userRole.findFirst({
    where: {
      userId: params.userId,
      roleId: params.roleId,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.userRole.update({
      where: {
        id: existing.id,
      },
      data: {
        assignedBy: SYSTEM_ACTOR,
        note: params.note,
        expiresAt: null,
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
    })

    return 'restored'
  }

  await client.userRole.create({
    data: {
      userId: params.userId,
      roleId: params.roleId,
      assignedBy: SYSTEM_ACTOR,
      note: params.note,
    },
  })

  return 'created'
}

async function upsertBusinessScene(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_SCENES)[number],
): Promise<SeedAction> {
  const existing = await client.businessScene.findUnique({ where: { code: seed.code } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.businessScene.update({
      where: { code: seed.code },
      data: {
        name: seed.name,
        description: seed.description,
        sortOrder: seed.sortOrder,
        isEnabled: true,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.businessScene.create({
    data: {
      code: seed.code,
      name: seed.name,
      description: seed.description,
      sortOrder: seed.sortOrder,
      isEnabled: true,
    },
  })

  return 'created'
}

async function upsertBusinessStage(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_STAGES)[number],
): Promise<SeedAction> {
  const existing = await client.businessStage.findUnique({ where: { code: seed.code } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.businessStage.update({
      where: { code: seed.code },
      data: {
        name: seed.name,
        description: seed.description,
        sortOrder: seed.sortOrder,
        isEnabled: true,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.businessStage.create({
    data: {
      code: seed.code,
      name: seed.name,
      description: seed.description,
      sortOrder: seed.sortOrder,
      isEnabled: true,
    },
  })

  return 'created'
}

async function upsertProduct(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_PRODUCTS)[number],
): Promise<SeedAction> {
  const existing = await client.product.findUnique({ where: { code: seed.code } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.product.update({
      where: { code: seed.code },
      data: {
        name: seed.name,
        category: seed.category,
        description: seed.description,
        sortOrder: seed.sortOrder,
        isEnabled: true,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.product.create({
    data: {
      code: seed.code,
      name: seed.name,
      category: seed.category,
      description: seed.description,
      sortOrder: seed.sortOrder,
      isEnabled: true,
    },
  })

  return 'created'
}

async function upsertMaterialType(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_MATERIAL_TYPES)[number],
): Promise<SeedAction> {
  const existing = await client.materialType.findUnique({ where: { code: seed.code } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.materialType.update({
      where: { code: seed.code },
      data: {
        name: seed.name,
        description: seed.description,
        sortOrder: seed.sortOrder,
        isEnabled: true,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.materialType.create({
    data: {
      code: seed.code,
      name: seed.name,
      description: seed.description,
      sortOrder: seed.sortOrder,
      isEnabled: true,
    },
  })

  return 'created'
}

async function upsertKnowledgePackage(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_KNOWLEDGE_PACKAGES)[number],
  relationIds: {
    businessSceneId: string
    businessStageId: string
    productId: string
    materialTypeId: string
  },
): Promise<SeedAction> {
  const existing = await client.knowledgePackage.findUnique({ where: { code: seed.code } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  const data = {
    name: seed.name,
    description: seed.description,
    owner: seed.owner,
    status: seed.status,
    sortOrder: seed.sortOrder,
    isEnabled: true,
    businessSceneId: relationIds.businessSceneId,
    businessStageId: relationIds.businessStageId,
    productId: relationIds.productId,
    materialTypeId: relationIds.materialTypeId,
  }

  if (existing?.deletedAt) {
    await client.knowledgePackage.update({
      where: { code: seed.code },
      data: {
        ...data,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.knowledgePackage.create({
    data: {
      code: seed.code,
      ...data,
    },
  })

  return 'created'
}

async function upsertFileAsset(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_FILE_ASSETS)[number],
): Promise<SeedAction> {
  const existing = await client.fileAsset.findUnique({ where: { storageKey: seed.storageKey } })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  const data = {
    name: seed.name,
    originalFilename: seed.originalFilename,
    extension: seed.extension,
    mimeType: seed.mimeType,
    size: seed.size,
    storageType: seed.storageType,
    checksum: seed.checksum,
    status: seed.status,
    owner: seed.owner,
    description: seed.description,
    isEnabled: true,
  }

  if (existing?.deletedAt) {
    await client.fileAsset.update({
      where: { storageKey: seed.storageKey },
      data: {
        ...data,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.fileAsset.create({
    data: {
      storageKey: seed.storageKey,
      ...data,
    },
  })

  return 'created'
}

async function upsertFileVersion(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_FILE_VERSIONS)[number],
  fileAssetId: string,
): Promise<SeedAction> {
  const existing = await client.fileVersion.findUnique({
    where: {
      fileAssetId_versionNumber: {
        fileAssetId,
        versionNumber: seed.versionNumber,
      },
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (seed.isCurrent) {
    await client.fileVersion.updateMany({
      where: {
        fileAssetId,
        deletedAt: null,
        isCurrent: true,
        versionNumber: {
          not: seed.versionNumber,
        },
      },
      data: {
        isCurrent: false,
        version: {
          increment: 1,
        },
      },
    })
  }

  const data = {
    originalFilename: seed.originalFilename,
    extension: seed.extension,
    mimeType: seed.mimeType,
    size: seed.size,
    storageType: seed.storageType,
    storageKey: seed.storageKey,
    checksum: seed.checksum,
    changeLog: seed.changeLog,
    isCurrent: seed.isCurrent,
    createdBy: BUSINESS_DEMO_ACTOR,
  }

  if (existing?.deletedAt) {
    await client.fileVersion.update({
      where: {
        fileAssetId_versionNumber: {
          fileAssetId,
          versionNumber: seed.versionNumber,
        },
      },
      data: {
        ...data,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.fileVersion.create({
    data: {
      fileAssetId,
      versionNumber: seed.versionNumber,
      ...data,
    },
  })

  return 'created'
}

async function upsertPackageFile(
  client: Prisma.TransactionClient,
  seed: (typeof BUSINESS_DEMO_PACKAGE_FILES)[number],
  relationIds: {
    knowledgePackageId: string
    fileAssetId: string
  },
): Promise<SeedAction> {
  const existing = await client.packageFile.findFirst({
    where: {
      knowledgePackageId: relationIds.knowledgePackageId,
      fileAssetId: relationIds.fileAssetId,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  const data = {
    displayName: seed.displayName,
    sortOrder: seed.sortOrder,
    isRequired: seed.isRequired,
    note: seed.note,
    createdBy: BUSINESS_DEMO_ACTOR,
  }

  if (existing?.deletedAt) {
    await client.packageFile.update({
      where: {
        id: existing.id,
      },
      data: {
        ...data,
        deletedAt: null,
        version: { increment: 1 },
      },
    })
    return 'restored'
  }

  await client.packageFile.create({
    data: {
      knowledgePackageId: relationIds.knowledgePackageId,
      fileAssetId: relationIds.fileAssetId,
      ...data,
    },
  })

  return 'created'
}

async function getBusinessSceneIdByCode(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.businessScene.findMany({
    where: {
      code: {
        in: BUSINESS_DEMO_SCENES.map((seed) => seed.code),
      },
    },
    select: {
      id: true,
      code: true,
    },
  })

  return mapCodeRecords(records)
}

async function getBusinessStageIdByCode(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.businessStage.findMany({
    where: {
      code: {
        in: BUSINESS_DEMO_STAGES.map((seed) => seed.code),
      },
    },
    select: {
      id: true,
      code: true,
    },
  })

  return mapCodeRecords(records)
}

async function getProductIdByCode(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.product.findMany({
    where: {
      code: {
        in: BUSINESS_DEMO_PRODUCTS.map((seed) => seed.code),
      },
    },
    select: {
      id: true,
      code: true,
    },
  })

  return mapCodeRecords(records)
}

async function getMaterialTypeIdByCode(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.materialType.findMany({
    where: {
      code: {
        in: BUSINESS_DEMO_MATERIAL_TYPES.map((seed) => seed.code),
      },
    },
    select: {
      id: true,
      code: true,
    },
  })

  return mapCodeRecords(records)
}

async function getKnowledgePackageIdByCode(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.knowledgePackage.findMany({
    where: {
      code: {
        in: BUSINESS_DEMO_KNOWLEDGE_PACKAGES.map((seed) => seed.code),
      },
    },
    select: {
      id: true,
      code: true,
    },
  })

  return mapCodeRecords(records)
}

function mapCodeRecords(records: { code: string; id: string }[]): Map<string, string> {
  return new Map(records.map((record) => [record.code, record.id]))
}

async function getFileAssetIdBySeedKey(client: Prisma.TransactionClient): Promise<Map<string, string>> {
  const records = await client.fileAsset.findMany({
    where: {
      storageKey: {
        in: BUSINESS_DEMO_FILE_ASSETS.map((fileAsset) => fileAsset.storageKey),
      },
    },
    select: {
      id: true,
      storageKey: true,
    },
  })
  const storageKeyToSeedKey = new Map(
    BUSINESS_DEMO_FILE_ASSETS.map((fileAsset) => [fileAsset.storageKey, fileAsset.key]),
  )

  return new Map(
    records.map((record) => [
      getRequiredId(storageKeyToSeedKey, record.storageKey, 'FileAsset seed key'),
      record.id,
    ]),
  )
}

function getRequiredId(map: Map<string, string>, key: string, entityName: string): string {
  const value = map.get(key)

  if (!value) {
    throw new Error(`Missing seeded ${entityName}: ${key}`)
  }

  return value
}

async function main(): Promise<void> {
  const prisma = new PrismaClient()

  try {
    const authorizationSummary = await seedAuthorizationData(prisma)
    const businessDemoSummary = await seedBusinessDemoData(prisma)
    console.log(
      JSON.stringify({
        message: 'Authorization seed completed',
        ...authorizationSummary,
      }),
    )
    console.log(
      JSON.stringify({
        message: 'Business demo seed completed',
        ...businessDemoSummary,
      }),
    )
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
}
