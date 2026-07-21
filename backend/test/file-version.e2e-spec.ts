import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { FileAsset, FileVersion, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { FileVersionRepository } from '../src/modules/file-version/file-version.repository'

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

type FileVersionOrderField = 'versionNumber' | 'originalFilename' | 'size' | 'createdAt' | 'updatedAt'

const existingFileAssetId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'

class FakeDatabaseService {
  async runInTransaction<TResult>(operation: (transactionClient: Prisma.TransactionClient) => Promise<TResult>): Promise<TResult> {
    return operation({} as Prisma.TransactionClient)
  }
}

class InMemoryFileVersionRepository {
  private readonly items: FileVersion[] = []

  async count(where: Prisma.FileVersionWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.FileVersionWhereInput
    orderBy: Prisma.FileVersionOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<FileVersion[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [FileVersionOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<FileVersion | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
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
      storageKey: 'mock/file-asset.pdf',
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

  async findActiveByAssetAndVersionNumber(fileAssetId: string, versionNumber: number): Promise<FileVersion | null> {
    return this.activeItems().find((item) => item.fileAssetId === fileAssetId && item.versionNumber === versionNumber) ?? null
  }

  async findByStorageKey(storageKey: string): Promise<FileVersion | null> {
    return this.items.find((item) => item.storageKey === storageKey) ?? null
  }

  async create(data: Prisma.FileVersionCreateInput): Promise<FileVersion> {
    const now = new Date()
    const item: FileVersion = {
      id: randomUUID(),
      fileAssetId: this.readConnectId(data.fileAsset) ?? existingFileAssetId,
      versionNumber: data.versionNumber,
      originalFilename: data.originalFilename,
      extension: data.extension,
      mimeType: data.mimeType,
      size: typeof data.size === 'bigint' ? data.size : BigInt(String(data.size ?? 0)),
      storageType: data.storageType,
      storageKey: data.storageKey,
      checksum: typeof data.checksum === 'string' ? data.checksum : null,
      changeLog: typeof data.changeLog === 'string' ? data.changeLog : null,
      isCurrent: typeof data.isCurrent === 'boolean' ? data.isCurrent : false,
      createdBy: data.createdBy,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.FileVersionUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      originalFilename: typeof data.originalFilename === 'string' ? data.originalFilename : current.originalFilename,
      extension: typeof data.extension === 'string' ? data.extension : current.extension,
      mimeType: typeof data.mimeType === 'string' ? data.mimeType : current.mimeType,
      size: typeof data.size === 'bigint' ? data.size : current.size,
      storageType: typeof data.storageType === 'string' ? data.storageType : current.storageType,
      storageKey: typeof data.storageKey === 'string' ? data.storageKey : current.storageKey,
      checksum: typeof data.checksum === 'string' ? data.checksum : current.checksum,
      changeLog: typeof data.changeLog === 'string' ? data.changeLog : current.changeLog,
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
      isCurrent: false,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  async clearCurrentByFileAssetId(fileAssetId: string): Promise<number> {
    let count = 0

    this.items.forEach((item) => {
      if (item.fileAssetId === fileAssetId && item.isCurrent && item.deletedAt === null) {
        item.isCurrent = false
        count += 1
      }
    })

    return count
  }

  async setCurrentWithVersion(id: string, version: number): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      isCurrent: true,
      updatedAt: new Date(),
      version: current.version + 1,
    }

    return 1
  }

  private filterItems(where: Prisma.FileVersionWhereInput): FileVersion[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.fileAssetId || item.fileAssetId === where.fileAssetId)
      .filter((item) => where.isCurrent === undefined || item.isCurrent === where.isCurrent)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.originalFilename, item.storageKey, item.changeLog ?? ''].some((value) =>
          value.toLowerCase().includes(keyword),
        )
      })
  }

  private extractKeyword(where: Prisma.FileVersionWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { originalFilename?: { contains?: string } }

      return typeof candidate.originalFilename?.contains === 'string'
    }) as { originalFilename?: { contains?: string } } | undefined

    return firstContains?.originalFilename?.contains?.toLowerCase()
  }

  private activeItems(): FileVersion[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | bigint | Date | null, right: string | number | boolean | bigint | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    if (typeof left === 'bigint' && typeof right === 'bigint') {
      return left > right ? 1 : left < right ? -1 : 0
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

describe('FileVersion API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(FileVersionRepository)
      .useClass(InMemoryFileVersionRepository)
      .overrideProvider(DatabaseService)
      .useClass(FakeDatabaseService)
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

  it('creates, filters, reads, updates, sets current and soft deletes a file version', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .set('x-request-id', 'stage-12-file-version-request')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 1,
        originalFilename: '千帆方案介绍-v1.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '9007199254740993',
        storageType: 'mock',
        storageKey: 'mock/file-version-v1.pdf',
        checksum: 'checksum-v1',
        changeLog: '初始版本',
        isCurrent: false,
        createdBy: '解决方案组',
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.requestId).toBe('stage-12-file-version-request')
    expect(createResponse.header['x-request-id']).toBe(createResponse.body.requestId)
    expect(createResponse.body.data.size).toBe('9007199254740993')

    const id = createResponse.body.data.id as string

    const listResponse = await authenticatedRequest(app)
      .get(`/api/v1/file-versions?page=1&pageSize=20&fileAssetId=${existingFileAssetId}&keyword=千帆`)
      .expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)

    const detailResponse = await authenticatedRequest(app).get(`/api/v1/file-versions/${id}`).expect(200)

    expect(detailResponse.body.data.originalFilename).toBe('千帆方案介绍-v1.pdf')

    const updateResponse = await authenticatedRequest(app)
      .put(`/api/v1/file-versions/${id}`)
      .send({
        changeLog: '补充说明',
        size: '2048',
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.version).toBe(2)
    expect(updateResponse.body.data.size).toBe('2048')

    const currentResponse = await authenticatedRequest(app)
      .patch(`/api/v1/file-versions/${id}/current`)
      .send({
        version: 2,
      })
      .expect(200)

    expect(currentResponse.body.data.isCurrent).toBe(true)
    expect(currentResponse.body.data.version).toBe(3)

    await authenticatedRequest(app).delete(`/api/v1/file-versions/${id}?version=3`).expect(204)
    await authenticatedRequest(app).get(`/api/v1/file-versions/${id}`).expect(404)
  })

  it('returns not found when file asset does not exist', async () => {
    const response = await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1f',
        versionNumber: 1,
        originalFilename: '缺失文件.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/missing-asset.pdf',
        createdBy: '解决方案组',
      })
      .expect(404)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('NOT_FOUND')
  })

  it('returns conflict for duplicate version number and storage key', async () => {
    await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 2,
        originalFilename: '版本2.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/version-2.pdf',
        createdBy: '解决方案组',
      })
      .expect(201)

    await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 2,
        originalFilename: '版本2重复.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/version-2-repeat.pdf',
        createdBy: '解决方案组',
      })
      .expect(409)

    await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 3,
        originalFilename: 'storageKey重复.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/version-2.pdf',
        createdBy: '解决方案组',
      })
      .expect(409)
  })

  it('returns version conflict for stale optimistic lock', async () => {
    const createResponse = await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 4,
        originalFilename: '冲突校验.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1024',
        storageType: 'mock',
        storageKey: 'mock/conflict-check.pdf',
        createdBy: '解决方案组',
      })
      .expect(201)

    const id = createResponse.body.data.id as string

    await authenticatedRequest(app)
      .put(`/api/v1/file-versions/${id}`)
      .send({
        changeLog: '第一次修改',
        version: 1,
      })
      .expect(200)

    await authenticatedRequest(app)
      .put(`/api/v1/file-versions/${id}`)
      .send({
        changeLog: '旧版本修改',
        version: 1,
      })
      .expect(409)
  })

  it('validates invalid uuid and create payloads with the global validation pipeline', async () => {
    await authenticatedRequest(app).get('/api/v1/file-versions/not-a-uuid').expect(400)

    const response = await authenticatedRequest(app)
      .post('/api/v1/file-versions')
      .send({
        fileAssetId: existingFileAssetId,
        versionNumber: 0,
        originalFilename: '',
        size: 'not-number',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
