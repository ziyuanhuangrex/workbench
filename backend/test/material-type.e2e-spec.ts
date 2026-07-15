import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { MaterialType, Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { MaterialTypeRepository } from '../src/modules/material-type/material-type.repository'

type MaterialTypeOrderField = 'code' | 'name' | 'sortOrder' | 'createdAt' | 'updatedAt'

class InMemoryMaterialTypeRepository {
  private readonly items: MaterialType[] = []

  async count(where: Prisma.MaterialTypeWhereInput): Promise<number> {
    return this.filterItems(where).length
  }

  async findMany(params: {
    where: Prisma.MaterialTypeWhereInput
    orderBy: Prisma.MaterialTypeOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<MaterialType[]> {
    const [sortBy, sortOrder] = Object.entries(params.orderBy)[0] as [MaterialTypeOrderField, 'asc' | 'desc']
    const multiplier = sortOrder === 'asc' ? 1 : -1

    return this.filterItems(params.where)
      .sort((left, right) => this.compareValues(left[sortBy], right[sortBy]) * multiplier)
      .slice(params.skip, params.skip + params.take)
  }

  async findActiveById(id: string): Promise<MaterialType | null> {
    return this.activeItems().find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<MaterialType | null> {
    return this.items.find((item) => item.code === code) ?? null
  }

  async create(data: Prisma.MaterialTypeCreateInput): Promise<MaterialType> {
    const now = new Date()
    const item: MaterialType = {
      id: randomUUID(),
      code: data.code,
      name: data.name,
      description: typeof data.description === 'string' ? data.description : null,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
      isEnabled: typeof data.isEnabled === 'boolean' ? data.isEnabled : true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    }

    this.items.push(item)

    return item
  }

  async updateWithVersion(id: string, version: number, data: Prisma.MaterialTypeUpdateInput): Promise<number> {
    const index = this.items.findIndex((item) => item.id === id && item.version === version && item.deletedAt === null)

    if (index < 0) {
      return 0
    }

    const current = this.items[index]
    this.items[index] = {
      ...current,
      code: typeof data.code === 'string' ? data.code : current.code,
      name: typeof data.name === 'string' ? data.name : current.name,
      description: typeof data.description === 'string' ? data.description : current.description,
      sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : current.sortOrder,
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

  private filterItems(where: Prisma.MaterialTypeWhereInput): MaterialType[] {
    const keyword = this.extractKeyword(where)

    if (!keyword) {
      return this.activeItems()
    }

    return this.activeItems().filter((item) =>
      [item.code, item.name].some((value) => value.toLowerCase().includes(keyword)),
    )
  }

  private extractKeyword(where: Prisma.MaterialTypeWhereInput): string | undefined {
    const firstContains = where.OR?.find((condition) => {
      const candidate = condition as { code?: { contains?: string } }

      return typeof candidate.code?.contains === 'string'
    }) as { code?: { contains?: string } } | undefined

    return firstContains?.code?.contains?.toLowerCase()
  }

  private activeItems(): MaterialType[] {
    return this.items.filter((item) => item.deletedAt === null)
  }

  private compareValues(left: string | number | boolean | Date | null, right: string | number | boolean | Date | null): number {
    if (left instanceof Date && right instanceof Date) {
      return left.getTime() - right.getTime()
    }

    return String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN')
  }
}

describe('MaterialType API e2e', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MaterialTypeRepository)
      .useClass(InMemoryMaterialTypeRepository)
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('creates, searches, reads, updates and soft deletes a material type', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/material-types')
      .send({
        code: 'solution-ppt',
        name: '方案PPT',
        description: '方案讲解材料',
        sortOrder: 30,
        isEnabled: true,
      })
      .expect(201)

    expect(createResponse.body.success).toBe(true)
    expect(createResponse.body.data.id).toBeDefined()
    expect(createResponse.body.data.version).toBe(1)

    const id = createResponse.body.data.id as string

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/material-types?page=1&pageSize=20&keyword=PPT&sortBy=sortOrder&sortOrder=asc')
      .expect(200)

    expect(listResponse.body.success).toBe(true)
    expect(listResponse.body.data.items).toHaveLength(1)
    expect(listResponse.body.data.pagination.total).toBe(1)

    const detailResponse = await request(app.getHttpServer()).get(`/api/v1/material-types/${id}`).expect(200)

    expect(detailResponse.body.data.code).toBe('solution-ppt')

    const updateResponse = await request(app.getHttpServer())
      .put(`/api/v1/material-types/${id}`)
      .send({
        isEnabled: false,
        version: 1,
      })
      .expect(200)

    expect(updateResponse.body.data.isEnabled).toBe(false)
    expect(updateResponse.body.data.version).toBe(2)

    await request(app.getHttpServer())
      .put(`/api/v1/material-types/${id}`)
      .send({
        name: '旧版本材料类型',
        version: 1,
      })
      .expect(409)

    await request(app.getHttpServer()).delete(`/api/v1/material-types/${id}?version=2`).expect(204)

    await request(app.getHttpServer()).get(`/api/v1/material-types/${id}`).expect(404)
  })

  it('validates create payloads with the global validation pipeline', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/material-types')
      .send({
        code: '材料编码',
        name: '',
      })
      .expect(400)

    expect(response.body.success).toBe(false)
    expect(response.body.code).toBe('VALIDATION_ERROR')
    expect(response.body.stack).toBeUndefined()
  })
})
