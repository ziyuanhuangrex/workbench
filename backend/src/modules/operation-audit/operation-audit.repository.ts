import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { DatabaseService } from '../../infrastructure/database/database.service'

export const operationAuditSelect = {
  id: true,
  actorUserId: true,
  action: true,
  resourceType: true,
  resourceId: true,
  result: true,
  summary: true,
  metadata: true,
  requestId: true,
  createdAt: true,
  actorUser: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
} satisfies Prisma.OperationAuditSelect

export type OperationAuditRecord = Prisma.OperationAuditGetPayload<{ select: typeof operationAuditSelect }>

@Injectable()
export class OperationAuditRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  create(data: Prisma.OperationAuditCreateInput): Promise<OperationAuditRecord> {
    return this.databaseService.operationAudit.create({ data, select: operationAuditSelect })
  }

  count(where: Prisma.OperationAuditWhereInput): Promise<number> {
    return this.databaseService.operationAudit.count({ where })
  }

  findMany(params: {
    where: Prisma.OperationAuditWhereInput
    skip: number
    take: number
  }): Promise<OperationAuditRecord[]> {
    return this.databaseService.operationAudit.findMany({
      ...params,
      select: operationAuditSelect,
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
    })
  }
}
