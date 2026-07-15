import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Prisma } from '@prisma/client'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { SearchKnowledgePackageRecord, SearchRepository } from '../src/modules/search/search.repository'

const ids = {
  packageId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
  packageWithoutFilesId: '927ed0a4-302b-45e1-8a01-cace7acbc00d',
  businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
  otherSceneId: 'a377ca85-028f-4e36-bc15-f24606c22762',
  businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
  productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
  materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
}

function createRecord(overrides: Partial<SearchKnowledgePackageRecord> = {}): SearchKnowledgePackageRecord {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: ids.packageId,
    code: 'qianfan-package',
    name: '千帆知识包',
    description: '千帆方案资料',
    owner: '解决方案组',
    status: 'ACTIVE',
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    version: 1,
    businessScene: {
      id: ids.businessSceneId,
      code: 'research',
      name: '研发域',
    },
    businessStage: {
      id: ids.businessStageId,
      code: 'solution',
      name: '方案设计',
    },
    product: {
      id: ids.productId,
      code: 'qianfan',
      name: '千帆大模型平台',
      category: 'AI',
    },
    materialType: {
      id: ids.materialTypeId,
      code: 'ppt',
      name: 'PPT材料',
    },
    packageFiles: [
      {
        id: 'c0feb827-9963-45d1-8844-169517b7bc2a',
        displayName: '千帆方案介绍',
        sortOrder: 20,
        isRequired: true,
        note: '售前必备',
        fileAsset: {
          id: 'f6a20f62-2807-4e42-bc39-6432eb0bf78f',
          name: '千帆方案介绍',
          originalFilename: '千帆方案介绍.pdf',
          extension: 'pdf',
          mimeType: 'application/pdf',
          status: 'ACTIVE',
          isEnabled: true,
          versions: [
            {
              id: 'cefa581b-2977-44ad-bfd7-2011655628e5',
              versionNumber: 2,
              originalFilename: '千帆方案介绍-v2.pdf',
              extension: 'pdf',
              mimeType: 'application/pdf',
              size: 9007199254740993n,
              checksum: null,
              createdAt: now,
            },
          ],
        },
      },
    ],
    ...overrides,
  }
}

class InMemorySearchRepository {
  private readonly items: SearchKnowledgePackageRecord[] = [
    createRecord(),
    createRecord({
      id: ids.packageWithoutFilesId,
      code: 'empty-package',
      name: '无文件知识包',
      businessScene: {
        id: ids.otherSceneId,
        code: 'operation',
        name: '经营域',
      },
      packageFiles: [],
    }),
  ]

  async countKnowledgePackages(where: Prisma.KnowledgePackageWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findKnowledgePackages(params: {
    where: Prisma.KnowledgePackageWhereInput
    orderBy: Prisma.KnowledgePackageOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<SearchKnowledgePackageRecord[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [
      keyof SearchKnowledgePackageRecord,
      'asc' | 'desc',
    ]
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => String(left[sortBy] ?? '').localeCompare(String(right[sortBy] ?? ''), 'zh-CN') * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  private filterItems(where: Prisma.KnowledgePackageWhereInput): SearchKnowledgePackageRecord[] {
    return this.items
      .filter((item) => !where.businessSceneId || item.businessScene.id === where.businessSceneId)
      .filter((item) => !where.businessStageId || item.businessStage.id === where.businessStageId)
      .filter((item) => !where.productId || item.product.id === where.productId)
      .filter((item) => !where.materialTypeId || item.materialType.id === where.materialTypeId)
      .filter((item) => !where.status || item.status === where.status)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => this.matchesHasFiles(item, where))
      .filter((item) => this.matchesKeyword(item, where))
  }

  private matchesHasFiles(item: SearchKnowledgePackageRecord, where: Prisma.KnowledgePackageWhereInput): boolean {
    if (!where.packageFiles) {
      return true
    }

    if ('some' in where.packageFiles) {
      return item.packageFiles.length > 0
    }

    if ('none' in where.packageFiles) {
      return item.packageFiles.length === 0
    }

    return true
  }

  private matchesKeyword(item: SearchKnowledgePackageRecord, where: Prisma.KnowledgePackageWhereInput): boolean {
    const keyword = this.extractKeyword(where)

    if (!keyword) {
      return true
    }

    const fileTexts = item.packageFiles.flatMap((packageFile) => [
      packageFile.displayName ?? '',
      packageFile.note ?? '',
      packageFile.fileAsset.name,
      packageFile.fileAsset.originalFilename,
      ...packageFile.fileAsset.versions.map((version) => `${version.originalFilename}`),
    ])

    return [item.code, item.name, item.description ?? '', item.owner, ...fileTexts].some((value) =>
      value.toLowerCase().includes(keyword),
    )
  }

  private extractKeyword(where: Prisma.KnowledgePackageWhereInput): string | undefined {
    const andConditions = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []
    const firstAnd = andConditions[0] as { OR?: Array<{ code?: { contains?: string } }> } | undefined

    return firstAnd?.OR?.find((condition) => typeof condition.code?.contains === 'string')?.code?.contains?.toLowerCase()
  }
}

describe('Search API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SearchRepository)
      .useClass(InMemorySearchRepository)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('searches without filters and returns unified response', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search/knowledge-packages')
      .set('x-request-id', 'stage-14-search-request')
      .expect(200)

    expect(response.body.success).toBe(true)
    expect(response.body.requestId).toBe('stage-14-search-request')
    expect(response.header['x-request-id']).toBe(response.body.requestId)
    expect(response.body.data.items.length).toBeGreaterThan(0)
  })

  it('supports single and multiple dimension filters', async () => {
    const singleResponse = await request(app.getHttpServer())
      .get(`/api/v1/search/knowledge-packages?businessSceneId=${ids.businessSceneId}`)
      .expect(200)

    expect(singleResponse.body.data.items).toHaveLength(1)

    const multiResponse = await request(app.getHttpServer())
      .get(
        `/api/v1/search/knowledge-packages?businessSceneId=${ids.businessSceneId}&businessStageId=${ids.businessStageId}&productId=${ids.productId}&materialTypeId=${ids.materialTypeId}`,
      )
      .expect(200)

    expect(multiResponse.body.data.items).toHaveLength(1)
  })

  it('supports keyword, packageStatus, hasFiles, pagination and sorting', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search/knowledge-packages?keyword=千帆&packageStatus=ACTIVE&hasFiles=true&page=1&pageSize=10&sortBy=name&sortOrder=asc')
      .expect(200)

    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.pagination.page).toBe(1)
  })

  it('returns empty pagination for no result', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/search/knowledge-packages?businessSceneId=${ids.businessSceneId}&keyword=不存在`)
      .expect(200)

    expect(response.body.data.items).toEqual([])
    expect(response.body.data.pagination.total).toBe(0)
    expect(response.body.data.pagination.totalPages).toBe(0)
  })

  it('returns currentVersion size as string and does not expose storageKey', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/search/knowledge-packages?businessSceneId=${ids.businessSceneId}`)
      .expect(200)

    const file = response.body.data.items[0].files[0]
    expect(file.currentVersion.size).toBe('9007199254740993')
    expect(file.fileAsset.storageKey).toBeUndefined()
    expect(file.currentVersion.storageKey).toBeUndefined()
  })

  it('validates invalid uuid, invalid boolean and non-whitelisted parameters', async () => {
    await request(app.getHttpServer()).get('/api/v1/search/knowledge-packages?businessSceneId=not-a-uuid').expect(400)
    await request(app.getHttpServer()).get('/api/v1/search/knowledge-packages?hasFiles=not-bool').expect(400)
    await request(app.getHttpServer()).get('/api/v1/search/knowledge-packages?unexpected=value').expect(400)
  })
})
