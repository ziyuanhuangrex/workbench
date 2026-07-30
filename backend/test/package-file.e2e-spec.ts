import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { FileAsset, KnowledgePackage, PackageFile, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { PackageFileRepository } from '../src/modules/package-file/package-file.repository'

const AUTHENTICATED_TEST_USER = 'dev-system-admin'

const e2eAuthUserRepository = {
  findByUsername: jest.fn(async (username: string) =>
    username === AUTHENTICATED_TEST_USER
      ? {
          id: '11111111-1111-4111-8111-111111111111',
          externalId: null,
          username: AUTHENTICATED_TEST_USER,
          displayName: 'Dev System Admin',
          departmentId: null,
          userType: 'INTERNAL',
          status: 'ACTIVE',
          isSystem: true,
          deletedAt: null,
        }
      : null,
  ),
  findByExternalId: jest.fn(async () => null),
}

const e2ePermissionService = {
  getEffectivePermissions: jest.fn(async () => new Set(ALL_PERMISSION_CODES)),
}

function authenticatedRequest(app: INestApplication) {
  const server = app.getHttpServer()

  return {
    get: (url: string) => request(server).get(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    post: (url: string) => request(server).post(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    put: (url: string) => request(server).put(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    patch: (url: string) => request(server).patch(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
    delete: (url: string) => request(server).delete(url).set('x-dev-user', AUTHENTICATED_TEST_USER),
  }
}

type PackageFileOrderField = 'sortOrder' | 'displayName' | 'createdAt' | 'updatedAt'

const existingPackageId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'
const existingFileAssetId = '30e75d33-6247-4cb6-8f8a-39df019ac435'

class InMemoryPackageFileRepository {
  private readonly items: PackageFile[] = []

  async count(where: Prisma.PackageFileWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.PackageFileWhereInput
    orderBy: Prisma.PackageFileOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<PackageFile[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [PackageFileOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<PackageFile | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findActiveKnowledgePackageById(id: string): Promise<KnowledgePackage | null> {
    if (id !== existingPackageId) {
      return null
    }

    const now = new Date('2026-07-15T00:00:00.000Z')

    return {
      id,
      code: 'qianfan-package',
      name: '千帆知识包',
      description: null,
      owner: '解决方案组',
      status: 'ACTIVE',
      sortOrder: 0,
      isEnabled: true,
      businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
      businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
      productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
      materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }
  }

  async findActiveFileAssetById(id: string): Promise<FileAsset | null> {
    if (id !== existingFileAssetId) {
      return null
    }

    const now = new Date('2026-07-15T00:00:00.000Z')

    return {
      id,
      name: '千帆方案介绍',
      originalFilename: '千帆方案介绍.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 1024,
      storageType: 'mock',
      storageKey: 'mock/qianfan.pdf',
      checksum: null,
      status: 'ACTIVE',
      owner: '解决方案组',
      description: null,
      isEnabled: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }
  }

  async findActiveByPackageAndFile(knowledgePackageId: string, fileAssetId: string): Promise<PackageFile | null> {
    return (
      this.activeItems().find((item) => item.knowledgePackageId === knowledgePackageId && item.fileAssetId === fileAssetId) ??
      null
    )
  }

  async create(data: Prisma.PackageFileCreateInput): Promise<PackageFile> {
    const now = new Date()
    const item: PackageFile = {
      id: randomUUID(),
      knowledgePackageId: this.readConnectId(data.knowledgePackage) ?? existingPackageId,
      fileAssetId: this.readConnectId(data.fileAsset) ?? existingFileAssetId,
      displayName: typeof data.displayName === 'string' ? data.displayName : null,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      isRequired: typeof data.isRequired === 'boolean' ? data.isRequired : false,
      note: typeof data.note === 'string' ? data.note : null,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      tagSearchText: typeof data.tagSearchText === 'string' ? data.tagSearchText : '',
      createdBy: data.createdBy,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.PackageFileUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      displayName: typeof data.displayName === 'string' || data.displayName === null ? data.displayName : current.displayName,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
      isRequired: typeof data.isRequired === 'boolean' ? data.isRequired : current.isRequired,
      note: typeof data.note === 'string' || data.note === null ? data.note : current.note,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : current.tags,
      tagSearchText: typeof data.tagSearchText === 'string' ? data.tagSearchText : current.tagSearchText,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      deletedAt: new Date(),
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  private filterItems(where: Prisma.PackageFileWhereInput): PackageFile[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.knowledgePackageId || item.knowledgePackageId === where.knowledgePackageId)
      .filter((item) => !where.fileAssetId || item.fileAssetId === where.fileAssetId)
      .filter((item) => where.isRequired === undefined || item.isRequired === where.isRequired)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.displayName ?? '', item.note ?? '', item.createdBy].some((value) => value.toLowerCase().includes(keyword))
      })
  }

  private extractKeyword(where: Prisma.PackageFileWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { displayName?: { contains?: string } }

      return typeof candidate.displayName?.contains === 'string'
    }) as { displayName?: { contains?: string } } | undefined

    return firstContains?.displayName?.contains?.toLowerCase()
  }

  private activeItems(): PackageFile[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    if (typeof left === 'number' && typeof right === 'number') {
      return left - right
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }

  private readConnectId(value: unknown): string | undefined {
    if (!value || typeof value !== 'object') {
      return undefined
    }

    const connect = (value as { connect?: unknown }).connect

    if (!connect || typeof connect !== 'object') {
      return undefined
    }

    const id = (connect as { id?: unknown }).id

    return typeof id === 'string' ? id : undefined
  }
}

describe('PackageFile API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PackageFileRepository)
      .useClass(InMemoryPackageFileRepository)
      .overrideProvider(AuthUserRepository)
      .useValue(e2eAuthUserRepository)
      .overrideProvider(EffectivePermissionService)
      .useValue(e2ePermissionService)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('adds, lists, reads, updates, reorders and removes a package file relation', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .set('x-request-id', 'stage-13-package-file-request')
      .send({
        knowledgePackageId: existingPackageId,
        fileAssetId: existingFileAssetId,
        displayName: '千帆方案介绍',
        sortOrder: 10,
        isRequired: true,
        note: '售前必备材料',
        tags: ['方案', '售前'],
        createdBy: '解决方案组',
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.requestId).toBe('stage-13-package-file-request')
    expect(createResponse.header['x-request-id']).toBe(createResponse.body.requestId)
    expect(createResponse.body.data.id).toBeDefined()

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get(`/api/v1/package-files?page=1&pageSize=20&knowledgePackageId=${existingPackageId}&keyword=千帆`)
      .expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/package-files/${id}`).expect(200)

    expect(detailResponse.body.data.fileAssetId).toBe(existingFileAssetId)
    expect(detailResponse.body.data.tags).toEqual(['方案', '售前'])

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/package-files/${id}`)
      .send({
        isRequired: false,
        note: '更新备注',
        tags: ['交付', '验收'],
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.version).toBe(2)
    expect(updateResponse.body.data.isRequired).toBe(false)
    expect(updateResponse.body.data.tags).toEqual(['交付', '验收'])

    const invalidUpdateResponse = await authenticatedRequest(app)
      .put(`/api/v1/package-files/${id}`)
      .send({
        tags: ['x'.repeat(65)],
        version: 2,
      })
      .expect(400)

    expect(invalidUpdateResponse.body.code).toBe('VALIDATION_ERROR')

    const detailAfterInvalidUpdate = await authenticatedRequest(app).get(`/api/v1/package-files/${id}`).expect(200)

    expect(detailAfterInvalidUpdate.body.data.note).toBe('更新备注')
    expect(detailAfterInvalidUpdate.body.data.tags).toEqual(['交付', '验收'])

    const reorderResponse = await authenticatedRequest(app)
      .patch(`/api/v1/package-files/${id}/sort-order`)
      .send({
        sortOrder: 99,
        version: 2,
      })
      .expect(200)

    expect(reorderResponse.body.data.sortOrder).toBe(99)
    expect(reorderResponse.body.data.version).toBe(3)

    await authenticatedRequest(app).delete(`/api/v1/package-files/${id}?version=3`).expect(204)
    await authenticatedRequest(app).get(`/api/v1/package-files/${id}`).expect(404)
  })

  it('returns not found for missing knowledge package or file asset', async () => {
    await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .send({
        knowledgePackageId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        fileAssetId: existingFileAssetId,
        createdBy: '解决方案组',
      })
      .expect(404)

    await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .send({
        knowledgePackageId: existingPackageId,
        fileAssetId: '30e75d33-6247-4cb6-8f8a-39df019ac436',
        createdBy: '解决方案组',
      })
      .expect(404)
  })

  it('returns conflict for duplicate active relation and stale optimistic lock', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .send({
        knowledgePackageId: existingPackageId,
        fileAssetId: existingFileAssetId,
        displayName: '重复关系校验',
        createdBy: '解决方案组',
      })
      .expect(201)

    await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .send({
        knowledgePackageId: existingPackageId,
        fileAssetId: existingFileAssetId,
        displayName: '重复关系校验',
        createdBy: '解决方案组',
      })
      .expect(409)

    await authenticatedRequest(app)
      .put(`/api/v1/package-files/${createResponse.body.data.id}`)
      .send({
        note: '第一次更新',
        version: 1,
      })
      .expect(200)

    await authenticatedRequest(app)
      .put(`/api/v1/package-files/${createResponse.body.data.id}`)
      .send({
        note: '旧版本更新',
        version: 1,
      })
      .expect(409)
  })

  it('validates invalid uuid and create payloads with the global validation pipeline', async () => {
    await authenticatedRequest(app).get('/api/v1/package-files/not-a-uuid').expect(400)

    const response = await authenticatedRequest(app)
      .post('/api/v1/package-files')
      .send({
        knowledgePackageId: existingPackageId,
        fileAssetId: existingFileAssetId,
        sortOrder: -1,
        createdBy: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
