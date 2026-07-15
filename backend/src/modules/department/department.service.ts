import { HttpStatus, Injectable } from '@nestjs/common'
import { Department, Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { BusinessException } from '../../common/exceptions/business.exception'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { DatabaseService } from '../../infrastructure/database/database.service'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { CreateDepartmentDto } from './dto/create-department.dto'
import { DepartmentTreeQueryDto } from './dto/department-tree-query.dto'
import { ListDepartmentsQueryDto } from './dto/list-departments-query.dto'
import { MoveDepartmentDto } from './dto/move-department.dto'
import { UpdateDepartmentDto } from './dto/update-department.dto'
import { DepartmentRepository } from './department.repository'

export const DEPARTMENT_MAX_DEPTH = 10

export interface DepartmentTreeNode extends Department {
  children: DepartmentTreeNode[]
}

@Injectable()
export class DepartmentService {
  constructor(
    private readonly departmentRepository: DepartmentRepository,
    private readonly databaseService: DatabaseService,
    private readonly logger: BackendLoggerService,
  ) {}

  async list(query: ListDepartmentsQueryDto): Promise<PaginatedResponse<Department>> {
    const where = this.buildListWhere(query)
    const total = await this.departmentRepository.count(where)
    const items = await this.departmentRepository.findMany({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  async findById(id: string): Promise<Department> {
    const department = await this.departmentRepository.findActiveById(id)

    if (!department) {
      throw this.notFoundException(id)
    }

    return department
  }

  async tree(query: DepartmentTreeQueryDto): Promise<DepartmentTreeNode[]> {
    const root = query.rootId ? await this.departmentRepository.findActiveById(query.rootId) : null

    if (query.rootId && !root) {
      throw this.notFoundException(query.rootId)
    }

    const where: Prisma.DepartmentWhereInput = {
      deletedAt: null,
    }

    if (query.isEnabled !== undefined) {
      where.isEnabled = query.isEnabled
    }

    if (root) {
      where.OR = [
        {
          id: root.id,
        },
        {
          path: {
            startsWith: `${root.path}/`,
          },
        },
      ]
    }

    const candidates = await this.departmentRepository.findTreeCandidates(where)
    const maxDepth = query.maxDepth ?? DEPARTMENT_MAX_DEPTH
    const minLevel = root?.level ?? 1
    const maxLevel = minLevel + maxDepth - 1
    const scopedCandidates = candidates.filter((item) => item.level <= maxLevel)

    return this.buildTree(scopedCandidates, root?.id ?? null)
  }

  async create(dto: CreateDepartmentDto): Promise<Department> {
    const code = dto.code.trim()
    const name = dto.name.trim()
    await this.ensureCodeIsAvailable(code)

    const department = await this.databaseService.runInTransaction(async (transactionClient) => {
      const id = randomUUID()
      const parent = dto.parentId ? await this.ensureParentExists(dto.parentId, transactionClient) : null
      const level = parent ? parent.level + 1 : 1
      this.ensureDepthAllowed(level)
      const path = this.buildPath(parent?.path ?? null, id)

      return this.departmentRepository.create(
        {
          id,
          code,
          name,
          description: this.normalizeOptionalText(dto.description),
          parent: parent
            ? {
                connect: {
                  id: parent.id,
                },
              }
            : undefined,
          path,
          level,
          sortOrder: dto.sortOrder ?? 0,
          isEnabled: dto.isEnabled ?? true,
        },
        transactionClient,
      )
    })

    this.logger.log(
      JSON.stringify({
        departmentId: department.id,
        code: department.code,
        parentId: department.parentId,
        level: department.level,
        version: department.version,
      }),
      'Department',
    )

    return department
  }

  async update(id: string, dto: UpdateDepartmentDto): Promise<Department> {
    await this.findById(id)

    const updatedCount = await this.departmentRepository.updateWithVersion(id, dto.version, {
      name: dto.name?.trim(),
      description: dto.description === undefined ? undefined : this.normalizeOptionalText(dto.description),
      sortOrder: dto.sortOrder,
      isEnabled: dto.isEnabled,
    })

    if (updatedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, dto.version)
    }

    const updated = await this.findById(id)
    this.logger.log(
      JSON.stringify({
        departmentId: updated.id,
        code: updated.code,
        parentId: updated.parentId,
        level: updated.level,
        version: updated.version,
      }),
      'Department',
    )

    return updated
  }

  async move(id: string, dto: MoveDepartmentDto): Promise<Department> {
    const moved = await this.databaseService.runInTransaction(async (transactionClient) => {
      const current = await this.departmentRepository.findActiveById(id, transactionClient)

      if (!current) {
        throw this.notFoundException(id)
      }

      if (dto.parentId === id) {
        throw this.badRequestException('Department cannot be its own parent', { id })
      }

      const parent = dto.parentId ? await this.ensureParentExists(dto.parentId, transactionClient) : null

      if (parent && this.isDescendantPath(parent.path, current.path)) {
        throw this.badRequestException('Department cannot be moved under its descendant', {
          id,
          parentId: parent.id,
        })
      }

      const descendants = await this.departmentRepository.findActiveDescendantsByPath(
        current.path,
        current.id,
        transactionClient,
      )
      const nextLevel = parent ? parent.level + 1 : 1
      const levelDelta = nextLevel - current.level
      const deepestLevel = descendants.reduce((maxLevel, descendant) => Math.max(maxLevel, descendant.level + levelDelta), nextLevel)
      this.ensureDepthAllowed(deepestLevel)

      const nextPath = this.buildPath(parent?.path ?? null, current.id)
      const updatedCount = await this.departmentRepository.updateHierarchyWithVersion(
        current.id,
        dto.version,
        {
          parentId: parent?.id ?? null,
          path: nextPath,
          level: nextLevel,
        },
        transactionClient,
      )

      if (updatedCount === 0) {
        await this.rejectMissingOrVersionConflict(current.id, dto.version, transactionClient)
      }

      for (const descendant of descendants) {
        await this.departmentRepository.updateDescendantHierarchy(
          descendant.id,
          {
            path: descendant.path.replace(current.path, nextPath),
            level: descendant.level + levelDelta,
          },
          transactionClient,
        )
      }

      const updated = await this.departmentRepository.findActiveById(current.id, transactionClient)

      if (!updated) {
        throw this.notFoundException(current.id)
      }

      this.logger.log(
        JSON.stringify({
          departmentId: updated.id,
          code: updated.code,
          parentId: updated.parentId,
          level: updated.level,
          version: updated.version,
          affectedDescendantCount: descendants.length,
        }),
        'Department',
      )

      return updated
    })

    return moved
  }

  async delete(id: string, version: number): Promise<void> {
    await this.findById(id)
    const children = await this.departmentRepository.findActiveChildren(id)

    if (children.length > 0) {
      throw new BusinessException({
        statusCode: HttpStatus.CONFLICT,
        code: ERROR_CODES.CONFLICT,
        message: 'Department has active child departments',
        logContext: {
          id,
          childCount: children.length,
        },
      })
    }

    const deletedCount = await this.departmentRepository.softDeleteWithVersion(id, version)

    if (deletedCount === 0) {
      await this.rejectMissingOrVersionConflict(id, version)
    }

    this.logger.log(
      JSON.stringify({
        departmentId: id,
        version,
      }),
      'Department',
    )
  }

  private buildListWhere(query: ListDepartmentsQueryDto): Prisma.DepartmentWhereInput {
    const where: Prisma.DepartmentWhereInput = {
      deletedAt: null,
    }
    const trimmedKeyword = query.keyword?.trim()

    if (query.parentId) {
      where.parentId = query.parentId
    }

    if (query.level !== undefined) {
      where.level = query.level
    }

    if (query.isEnabled !== undefined) {
      where.isEnabled = query.isEnabled
    }

    if (!trimmedKeyword) {
      return where
    }

    where.OR = [
      {
        code: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        name: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
      {
        description: {
          contains: trimmedKeyword,
          mode: 'insensitive',
        },
      },
    ]

    return where
  }

  private buildTree(items: Department[], rootId: string | null): DepartmentTreeNode[] {
    const nodeById = new Map<string, DepartmentTreeNode>()

    for (const item of items) {
      nodeById.set(item.id, {
        ...item,
        children: [],
      })
    }

    const roots: DepartmentTreeNode[] = []

    for (const item of items) {
      const node = nodeById.get(item.id)

      if (!node) {
        continue
      }

      if (rootId && item.id === rootId) {
        roots.push(node)
        continue
      }

      if (!rootId && item.parentId === null) {
        roots.push(node)
        continue
      }

      const parent = item.parentId ? nodeById.get(item.parentId) : undefined

      if (parent) {
        parent.children.push(node)
      }
    }

    return roots
  }

  private async ensureCodeIsAvailable(code: string): Promise<void> {
    const existing = await this.departmentRepository.findByCode(code)

    if (!existing) {
      return
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.CONFLICT,
      message: 'Department code already exists',
      logContext: {
        code,
      },
    })
  }

  private async ensureParentExists(parentId: string, transactionClient: Prisma.TransactionClient): Promise<Department> {
    const parent = await this.departmentRepository.findActiveById(parentId, transactionClient)

    if (!parent) {
      throw this.notFoundException(parentId)
    }

    return parent
  }

  private buildPath(parentPath: string | null, id: string): string {
    return parentPath ? `${parentPath}/${id}` : `/${id}`
  }

  private isDescendantPath(candidatePath: string, currentPath: string): boolean {
    return candidatePath.startsWith(`${currentPath}/`)
  }

  private ensureDepthAllowed(level: number): void {
    if (level <= DEPARTMENT_MAX_DEPTH) {
      return
    }

    throw this.badRequestException('Department hierarchy exceeds maximum depth', {
      level,
      maxDepth: DEPARTMENT_MAX_DEPTH,
    })
  }

  private normalizeOptionalText(value?: string): string | null {
    if (value === undefined) {
      return null
    }

    const trimmed = value.trim()

    return trimmed.length > 0 ? trimmed : null
  }

  private notFoundException(id: string): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.NOT_FOUND,
      code: ERROR_CODES.NOT_FOUND,
      message: 'Department not found',
      logContext: {
        id,
      },
    })
  }

  private badRequestException(message: string, logContext: Record<string, unknown>): BusinessException {
    return new BusinessException({
      statusCode: HttpStatus.BAD_REQUEST,
      code: ERROR_CODES.BAD_REQUEST,
      message,
      logContext,
    })
  }

  private async rejectMissingOrVersionConflict(
    id: string,
    version: number,
    transactionClient?: Prisma.TransactionClient,
  ): Promise<never> {
    const latest = await this.departmentRepository.findActiveById(id, transactionClient)

    if (!latest) {
      throw this.notFoundException(id)
    }

    throw new BusinessException({
      statusCode: HttpStatus.CONFLICT,
      code: ERROR_CODES.VERSION_CONFLICT,
      message: 'Department version conflict',
      logContext: {
        id,
        version,
      },
    })
  }
}
