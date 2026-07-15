import { Injectable } from '@nestjs/common'
import { Department, Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

@Injectable()
export class DepartmentRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.DepartmentWhereInput): Promise<number> {
    return this.databaseService.department.count({ where })
  }

  async findMany(params: {
    where: Prisma.DepartmentWhereInput
    orderBy: Prisma.DepartmentOrderByWithRelationInput
    skip: number
    take: number
  }): Promise<Department[]> {
    return this.databaseService.department.findMany(params)
  }

  async findActiveById(id: string, client?: Prisma.TransactionClient): Promise<Department | null> {
    return this.getClient(client).department.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findByCode(code: string): Promise<Department | null> {
    return this.databaseService.department.findUnique({
      where: {
        code,
      },
    })
  }

  async findActiveChildren(parentId: string): Promise<Department[]> {
    return this.databaseService.department.findMany({
      where: {
        parentId,
        deletedAt: null,
      },
    })
  }

  async findActiveDescendantsByPath(pathPrefix: string, selfId: string, client?: Prisma.TransactionClient): Promise<Department[]> {
    return this.getClient(client).department.findMany({
      where: {
        deletedAt: null,
        id: {
          not: selfId,
        },
        path: {
          startsWith: `${pathPrefix}/`,
        },
      },
      orderBy: {
        level: 'asc',
      },
    })
  }

  async create(data: Prisma.DepartmentCreateInput, client?: Prisma.TransactionClient): Promise<Department> {
    return this.getClient(client).department.create({ data })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.DepartmentUpdateInput): Promise<number> {
    const result = await this.databaseService.department.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        ...data,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async updateHierarchyWithVersion(
    id: string,
    version: number,
    data: Pick<Prisma.DepartmentUncheckedUpdateManyInput, 'parentId' | 'path' | 'level'>,
    client: Prisma.TransactionClient,
  ): Promise<number> {
    const result = await client.department.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        ...data,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async updateDescendantHierarchy(
    id: string,
    data: Pick<Prisma.DepartmentUncheckedUpdateInput, 'path' | 'level'>,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    await client.department.update({
      where: {
        id,
      },
      data,
    })
  }

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const result = await this.databaseService.department.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async findTreeCandidates(where: Prisma.DepartmentWhereInput): Promise<Department[]> {
    return this.databaseService.department.findMany({
      where,
      orderBy: [
        {
          sortOrder: 'asc',
        },
        {
          name: 'asc',
        },
      ],
    })
  }

  private getClient(client?: Prisma.TransactionClient): Prisma.TransactionClient | DatabaseService {
    return client ?? this.databaseService
  }
}
