import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Permission, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { PermissionRepository } from '../src/modules/permission/permission.repository'

type PermissionOrderField =
  | 'code'
  | 'name'
  | 'module'
  | 'action'
  | 'scope'
  | 'permissionType'
  | 'isSystem'
  | 'sortOrder'
  | 'createdAt'
  | 'updatedAt'

class InMemoryPermissionRepository {
  private readonly items: Permission[] = [this.createSystemPermission()]

  async count(where: Prisma.PermissionWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.PermissionWhereInput
    orderBy: Prisma.PermissionOrderByWithRelationInput | Prisma.PermissionOrderByWithRelationInput[]
    skip: number
    take: number
  }): Promise<Permission[]> {
    const orderBy = Array.isArray(params.orderBy) ? params.orderBy : [params.orderBy]

    return this.filterItems(params.where)
      .sort((left, right) => this.compareByOrder(left, right, orderBy))
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<Permission | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<Permission | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async findByModuleAndAction(module: string, action: string): Promise<Permission | null> {
    return this.items.find((item) => item.module === module && item.action === action) ?? null
  }

  async create(data: Prisma.PermissionCreateInput): Promise<Permission> {
    const now = new Date()
    const item: Permission = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
      module: data.module,
      action: data.action,
      scope: data.scope ?? 'GLOBAL',
      permissionType: data.permissionType ?? 'API',
      isSystem: typeof data.isSystem === 'boolean' ? data.isSystem : false,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.PermissionUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      name: typeof data.name === 'string' ? data.name : current.name,
      description: typeof data.description === 'string' || data.description === null ? data.description : current.description,
      scope: typeof data.scope === 'string' ? data.scope : current.scope,
      permissionType: typeof data.permissionType === 'string' ? data.permissionType : current.permissionType,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : current.isEnabled,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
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

  private filterItems(where: Prisma.PermissionWhereInput): Permission[] {
    const keyword = this.extractKeyword(where)

    return this.activeItems()
      .filter((item) => !where.module || item.module === where.module)
      .filter((item) => !where.action || item.action === where.action)
      .filter((item) => !where.scope || item.scope === where.scope)
      .filter((item) => !where.permissionType || item.permissionType === where.permissionType)
      .filter((item) => where.isSystem === undefined || item.isSystem === where.isSystem)
      .filter((item) => where.isEnabled === undefined || item.isEnabled === where.isEnabled)
      .filter((item) => {
        if (!keyword) {
          return true
        }

        return [item.code, item.name, item.description ?? '', item.module, item.action].some((value) =>
          value.toLowerCase().includes(keyword),
        )
      })
  }

  private extractKeyword(where: Prisma.PermissionWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): Permission[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareByOrder(
    left: Permission,
    right: Permission,
    orderBy: Prisma.PermissionOrderByWithRelationInput[],
  ): number {
    for (const order of orderBy) {
      const [field, direction] = Object.entries(order)[0] as [PermissionOrderField, 'asc' | 'desc']
      const multiplier = direction === 'asc' ? 1 : -1
      const compared = this.compareValues(left[field], right[field]) * multiplier

      if (compared !== 0) {
        return compared
      }
    }

    return 0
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

  private createSystemPermission(): Permission {
    const now = new Date('2026-07-16T00:00:00.000Z')

    return {
      id: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
      code: 'permission:manage',
      name: '管理权限',
      description: '平台内置权限',
      module: 'permission',
      action: 'manage',
      scope: 'GLOBAL',
      permissionType: 'API',
      isSystem: true,
      isEnabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }
  }
}

describe('Permission API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PermissionRepository)
      .useClass(InMemoryPermissionRepository)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('creates a permission, auto generates code, lists, reads, updates and deletes a normal permission', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .set('x-request-id', 'stage-19-permission-request')
      .send({
        name: '查看知识包',
        module: ' Knowledge-Package ',
        action: ' View ',
        scope: 'GLOBAL',
        permissionType: 'API',
        sortOrder: 10,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.requestId).toBe('stage-19-permission-request')
    expect(createResponse.header['x-request-id']).toBe(createResponse.body.requestId)
    expect(createResponse.body.data.code).toBe('knowledge-package:view')
    expect(createResponse.body.data.module).toBe('knowledge-package')
    expect(createResponse.body.data.action).toBe('view')
    expect(createResponse.body.data.isSystem).toBe(false)

    const permissionId = createResponse.body.data.id as string

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/permissions?page=1&pageSize=20&keyword=知识包&module=Knowledge-Package&action=View&scope=GLOBAL&permissionType=API&isSystem=false&isEnabled=true')
      .expect(200)

    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await request(app.getHttpServer()).get(`/api/v1/permissions/${permissionId}`).expect(200)

    expect(detailResponse.body.data.name).toBe('查看知识包')

    const updateResponse = await request(app.getHttpServer())
      .put(`/api/v1/permissions/${permissionId}`)
      .send({
        name: '维护知识包',
        scope: 'DEPARTMENT',
        permissionType: 'BUTTON',
        isEnabled: false,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.scope).toBe('DEPARTMENT')
    expect(updateResponse.body.data.permissionType).toBe('BUTTON')
    expect(updateResponse.body.data.isEnabled).toBe(false)
    expect(updateResponse.body.data.version).toBe(2)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${permissionId}`)
      .send({
        name: '旧版本',
        version: 1,
      })
      .expect(409)

    await request(app.getHttpServer()).delete(`/api/v1/permissions/${permissionId}?version=2`).expect(204)
    await request(app.getHttpServer()).get(`/api/v1/permissions/${permissionId}`).expect(404)
  })

  it('rejects client code, isSystem and duplicate module action', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        code: 'file:view',
        name: '查看文件',
        module: 'file',
        action: 'view',
      })
      .expect(400)

    await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        isSystem: true,
        name: '查看文件',
        module: 'file',
        action: 'view',
      })
      .expect(400)

    await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        name: '下载文件',
        module: 'file',
        action: 'download',
      })
      .expect(201)

    await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        name: '重复下载文件',
        module: 'FILE',
        action: 'DOWNLOAD',
      })
      .expect(409)

    const response = await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        name: '',
        module: 'bad module',
        action: 'view',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })

  it('protects system permissions from scope, permissionType, disable and delete while allowing safe fields', async () => {
    const systemPermissionId = '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e'

    const updateResponse = await request(app.getHttpServer())
      .put(`/api/v1/permissions/${systemPermissionId}`)
      .send({
        name: '系统权限管理',
        description: '更新后的内置权限说明',
        sortOrder: 1,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.name).toBe('系统权限管理')
    expect(updateResponse.body.data.version).toBe(2)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${systemPermissionId}`)
      .send({
        scope: 'RESOURCE',
        version: 2,
      })
      .expect(409)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${systemPermissionId}`)
      .send({
        permissionType: 'MENU',
        version: 2,
      })
      .expect(409)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${systemPermissionId}`)
      .send({
        isEnabled: false,
        version: 2,
      })
      .expect(409)

    await request(app.getHttpServer()).delete(`/api/v1/permissions/${systemPermissionId}?version=2`).expect(409)
  })

  it('validates invalid uuid and rejects code, module, action or isSystem updates', async () => {
    await request(app.getHttpServer()).get('/api/v1/permissions/not-a-uuid').expect(400)

    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/permissions')
      .send({
        name: '更新保护',
        module: 'system',
        action: 'view',
      })
      .expect(201)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${createResponse.body.data.id}`)
      .send({
        code: 'system:update',
        version: 1,
      })
      .expect(400)

    await request(app.getHttpServer())
      .put(`/api/v1/permissions/${createResponse.body.data.id}`)
      .send({
        module: 'system',
        action: 'update',
        isSystem: true,
        version: 1,
      })
      .expect(400)
  })
})
