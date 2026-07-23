import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { ListOperationAuditsQueryDto } from './dto/list-operation-audits-query.dto'
import { OperationAuditFiltersQueryDto } from './dto/operation-audit-filters-query.dto'
import {
  OperationAuditAction,
  OperationAuditContext,
  OperationAuditResourceType,
  OperationAuditResult,
} from './operation-audit.constants'
import { OperationAuditRecord, OperationAuditRepository } from './operation-audit.repository'

const SENSITIVE_KEY = /password|authorization|token|cookie|storagekey|objectkey|filepath|localpath|requestbody|body|stack|error/i

export function sanitizeAuditMetadata(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditMetadata(item) ?? null)
  }
  if (typeof value === 'object') {
    const clean: Record<string, Prisma.InputJsonValue> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(key)) continue
      const sanitized = sanitizeAuditMetadata(item)
      if (sanitized !== undefined) clean[key] = sanitized
    }
    return clean
  }
  if (['string', 'number', 'boolean'].includes(typeof value)) return value as string | number | boolean
  return String(value)
}

export interface RecordOperationAuditInput {
  context: OperationAuditContext
  action: OperationAuditAction
  resourceType: OperationAuditResourceType
  resourceId?: string
  result: OperationAuditResult
  summary: string
  metadata?: unknown
}

export const OPERATION_AUDIT_EXPORT_LIMIT = 1000

export interface OperationAuditCsvExport {
  content: string
  filename: string
  exportedCount: number
  truncated: boolean
}

@Injectable()
export class OperationAuditService {
  constructor(
    private readonly repository: OperationAuditRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListOperationAuditsQueryDto): Promise<PaginatedResponse<OperationAuditRecord>> {
    const where = this.buildWhere(query)
    const [total, items] = await Promise.all([
      this.repository.count(where),
      this.repository.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    ])
    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async exportCsv(
    query: OperationAuditFiltersQueryDto,
    context: OperationAuditContext,
  ): Promise<OperationAuditCsvExport> {
    const where = this.buildWhere(query)
    const total = await this.repository.count(where)
    const items = await this.repository.findMany({ where, skip: 0, take: OPERATION_AUDIT_EXPORT_LIMIT })
    const truncated = total > OPERATION_AUDIT_EXPORT_LIMIT
    const content = createOperationAuditCsv(items, truncated)

    await this.recordSuccess({
      context,
      action: 'operation-audit:export',
      resourceType: 'operation-audit',
      summary: `导出操作日志 ${items.length} 条`,
      metadata: { filters: compactAuditFilters(query), exportedCount: items.length, totalMatched: total, truncated },
    })

    return {
      content,
      filename: `operation-audits-${new Date().toISOString().slice(0, 10)}.csv`,
      exportedCount: items.length,
      truncated,
    }
  }

  recordSuccess(input: Omit<RecordOperationAuditInput, 'result'>): Promise<void> {
    return this.recordSafely({ ...input, result: 'success' })
  }

  recordFailure(input: Omit<RecordOperationAuditInput, 'result'>): Promise<void> {
    return this.recordSafely({ ...input, result: 'failure' })
  }

  private async recordSafely(input: RecordOperationAuditInput): Promise<void> {
    try {
      await this.repository.create({
        actorUser: { connect: { id: input.context.actorUserId } },
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        result: input.result,
        summary: input.summary.slice(0, 500),
        metadata: sanitizeAuditMetadata(input.metadata),
        requestId: input.context.requestId?.slice(0, 128) ?? null,
      })
    } catch {
      this.logger.error('Operation audit write failed', undefined, 'OperationAudit')
    }
  }

  private buildWhere(query: OperationAuditFiltersQueryDto): Prisma.OperationAuditWhereInput {
    return {
      actorUserId: query.actorUserId,
      action: query.action,
      resourceType: query.resourceType,
      resourceId: query.resourceId,
      result: query.result,
      createdAt: query.startTime || query.endTime
        ? {
            gte: query.startTime ? new Date(query.startTime) : undefined,
            lte: query.endTime ? new Date(query.endTime) : undefined,
          }
        : undefined,
    }
  }
}

const CSV_HEADERS = ['操作时间', '操作类型', '资源类型', '资源 ID', '操作结果', '操作说明', '操作人显示名', '操作人用户名', 'requestId']

export function createOperationAuditCsv(items: OperationAuditRecord[], truncated = false): string {
  const rows = items.map((item) => [
    item.createdAt.toISOString(), item.action, item.resourceType, item.resourceId, item.result, item.summary,
    item.actorUser?.displayName, item.actorUser?.username, item.requestId,
  ])
  if (truncated) rows.push(['', '', '', '', '', `结果已截断，仅导出前 ${OPERATION_AUDIT_EXPORT_LIMIT} 条`, '', '', ''])
  return `\uFEFF${[CSV_HEADERS, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}\r\n`
}

export function escapeCsvCell(value: unknown): string {
  let cell = value === undefined || value === null ? '' : String(value)
  if (/^[\s]*[=+\-@]/.test(cell)) cell = `'${cell}`
  return `"${cell.replace(/"/g, '""')}"`
}

function compactAuditFilters(query: OperationAuditFiltersQueryDto): Record<string, string> {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ''))
}
