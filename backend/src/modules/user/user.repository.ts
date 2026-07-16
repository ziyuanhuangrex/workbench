import { Injectable } from '@nestjs/common'
import { Department, Prisma, User } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const userSelect = {
  id: true,
  externalId: true,
  username: true,
  displayName: true,
  email: true,
  phone: true,
  employeeNumber: true,
  departmentId: true,
  userType: true,
  status: true,
  isSystem: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  version: true,
  department: {
    select: {
      id: true,
      code: true,
      name: true,
      parentId: true,
      path: true,
      level: true,
      isEnabled: true,
    },
  },
} satisfies Prisma.UserSelect

export type UserRecord = Prisma.UserGetPayload<{
  select: typeof userSelect
}>

@Injectable()
export class UserRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async count(where: Prisma.UserWhereInput): Promise<number> {
    return this.databaseService.user.count({ where })
  }

  async findMany(params: {
    where: Prisma.UserWhereInput
    orderBy: Prisma.UserOrderByWithRelationInput | Prisma.UserOrderByWithRelationInput[]
    skip: number
    take: number
  }): Promise<UserRecord[]> {
    return this.databaseService.user.findMany({
      ...params,
      select: userSelect,
    })
  }

  async findActiveById(id: string): Promise<User | null> {
    return this.databaseService.user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async findActiveRecordById(id: string): Promise<UserRecord | null> {
    return this.databaseService.user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      select: userSelect,
    })
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.databaseService.user.findUnique({
      where: {
        username,
      },
    })
  }

  async findByExternalId(externalId: string): Promise<User | null> {
    return this.databaseService.user.findUnique({
      where: {
        externalId,
      },
    })
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.databaseService.user.findUnique({
      where: {
        email,
      },
    })
  }

  async findByEmployeeNumber(employeeNumber: string): Promise<User | null> {
    return this.databaseService.user.findUnique({
      where: {
        employeeNumber,
      },
    })
  }

  async findActiveDepartmentById(id: string): Promise<Department | null> {
    return this.databaseService.department.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    })
  }

  async create(data: Prisma.UserCreateInput): Promise<UserRecord> {
    return this.databaseService.user.create({
      data,
      select: userSelect,
    })
  }

  async updateWithVersion(id: string, version: number, data: Prisma.UserUpdateInput): Promise<number> {
    const result = await this.databaseService.user.updateMany({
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

  async updateDepartmentWithVersion(id: string, version: number, departmentId: string | null): Promise<number> {
    const result = await this.databaseService.user.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        departmentId,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async updateStatusWithVersion(id: string, version: number, status: string): Promise<number> {
    const result = await this.databaseService.user.updateMany({
      where: {
        id,
        version,
        deletedAt: null,
      },
      data: {
        status,
        version: {
          increment: 1,
        },
      },
    })

    return result.count
  }

  async softDeleteWithVersion(id: string, version: number): Promise<number> {
    const result = await this.databaseService.user.updateMany({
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
}
