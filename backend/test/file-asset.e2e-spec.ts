import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { FileAsset, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { FileAssetRepository } from '../src/modules/file-asset/file-asset.repository'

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

type FileAssetOrderField =
  | 'name'
  | 'originalFilename'
  | 'extension'
  | 'mimeType'
  | 'status'
  | 'size'
  | 'createdAt'
  | 'updatedAt'

class InMemoryFileAssetRepository {
  private readonly items: FileAsset[] = []

  async count(where: Prisma.FileAssetWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.FileAssetWhereInput
    orderBy: Prisma.FileAssetOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FileAsset[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [FileAssetOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<FileAsset | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByStorageKey(storageKey: string): Promise<FileAsset | null> {
    return this.items.find((item) => item.storageKey === storageKey) ?? null
  }

  async create(data: Prisma.FileAssetCreateInput): Promise<FileAsset> {
    const now = new Date()
    const item: FileAsset = {
      id: randomUUID(),
      name: data.name,
      originalFilename: data.originalFilename,
      extension: data.extension,
      mimeType: data.mimeType,
      size: typeof data.size === 'number' ? data.size : 0,
      storageType: data.storageType,
      storageKey: data.storageKey,
      checksum: typeof data.checksum === 'string' ? data.checksum : null,
      status: typeof data.status === 'string' ? data.status : 'ACTIVE',
      owner: data.owner,
      description: typeof data.description === 'string' ? data.description : null,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.FileAssetUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      name: typeof data.name === 'string' ? data.name : current.name,
      originalFilename: typeof data.originalFilename === 'string' ? data.originalFilename : current.originalFilename,
      extension: typeof data.extension === 'string' ? data.extension : current.extension,
      mimeType: typeof data.mimeType === 'string' ? data.mimeType : current.mimeType,
      size: typeof data.size === 'number' ? data.size : current.size,
      storageType: typeof data.storageType === 'string' ? data.storageType : current.storageType,
      storageKey: typeof data.storageKey === 'string' ? data.storageKey : current.storageKey,
      checksum: typeof data.checksum === 'string' ? data.checksum : current.checksum,
      status: typeof data.status === 'string' ? data.status : current.status,
      owner: typeof data.owner === 'string' ? data.owner : current.owner,
      description: typeof data.description === 'string' ? data.description : current.description,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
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

  async countActivePackageFiles(): Promise<number> {
    return 0
  }

  private filterItems(where: Prisma.FileAssetWhereInput): FileAsset[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.status || item.status === where.status)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.name, item.originalFilename, item.description ?? '', item.storageKey].some((value) =>
          value.toLowerCase().includes(keyword),
        )
      })
  }

  private extractKeyword(where: Prisma.FileAssetWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { name?: { contains?: string } }

      return typeof candidate.name?.contains === 'string'
    }) as { name?: { contains?: string } } | undefined

    return firstContains?.name?.contains?.toLowerCase()
  }

  private activeItems(): FileAsset[] {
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
}

describe('FileAsset API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FileAssetRepository)
      .useClass(InMemoryFileAssetRepository)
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

  it('creates, searches, reads, updates and soft deletes a file asset', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/file-assets')
      .send({
        name: '千帆方案介绍',
        originalFilename: '千帆方案介绍.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 1024,
        storageType: 'mock',
        storageKey: 'mock/qianfan-solution.pdf',
        checksum: 'checksum-001',
        status: 'ACTIVE',
        owner: '解决方案组',
        description: '千帆方案文件元数据',
        isEnabled: true,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get('/api/v1/file-assets?page=1&pageSize=20&keyword=千帆&sortBy=createdAt&sortOrder=desc')
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/file-assets/${id}`).expect(200)

    expect(detailResponse.body.data.storageKey).toBe('mock/qianfan-solution.pdf')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/file-assets/${id}`)
      .send({
        status: 'ARCHIVED',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.status).toBe('ARCHIVED')
    expect(updateResponse.body.data.version).toBe(2)

    await authenticatedRequest(app)
      .put(`/api/v1/file-assets/${id}`)
      .send({
        name: '旧版本文件',
        version: 1,
      })
      .expect(409)

    await authenticatedRequest(app).delete(`/api/v1/file-assets/${id}?version=2`).expect(204)

    await authenticatedRequest(app).get(`/api/v1/file-assets/${id}`).expect(404)
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/file-assets')
      .send({
        name: '',
        size: -1,
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
