import { Department } from '@prisma/client'
import { ERROR_CODES } from '../../common/constants/error-codes'
import { DepartmentRepository } from './department.repository'
import { DEPARTMENT_MAX_DEPTH, DepartmentService } from './department.service'

function createDepartment(overrides: Partial<Department> = {}): Department {
  const now = new Date('2026-07-15T00:00:00.000Z')
  const id = overrides.id ?? '73f945ad-8356-42f3-80e3-064e0c90db2f'

  return {
    id,
    code: 'rd',
    name: '研发域',
    description: '研发部门',
    parentId: null,
    path: `/${id}`,
    level: 1,
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    version: 1,
    ...overrides,
  }
}

describe('DepartmentService', () => {
  let repository: jest.Mocked<DepartmentRepository>
  let databaseService: { runInTransaction: jest.Mock }
  let service: DepartmentService

  beforeEach(() => {
    repository = {
      count: jest.fn(),
      findMany: jest.fn(),
      findActiveById: jest.fn(),
      findByCode: jest.fn(),
      findActiveChildren: jest.fn(),
      findActiveDescendantsByPath: jest.fn(),
      create: jest.fn(),
      updateWithVersion: jest.fn(),
      updateHierarchyWithVersion: jest.fn(),
      updateDescendantHierarchy: jest.fn(),
      softDeleteWithVersion: jest.fn(),
      findTreeCandidates: jest.fn(),
    } as unknown as jest.Mocked<DepartmentRepository>
    databaseService = {
      runInTransaction: jest.fn(async (operation: (transactionClient: object) => Promise<unknown>) =>
        operation({ transaction: true }),
      ),
    }
    service = new DepartmentService(repository, databaseService as never, { log: jest.fn() } as never)
  })

  it('creates a root department with backend generated path and level', async () => {
    const created = createDepartment()
    repository.findByCode.mockResolvedValue(null)
    repository.create.mockResolvedValue(created)

    const result = await service.create({
      code: ' rd ',
      name: ' 研发域 ',
      sortOrder: 10,
      isEnabled: true,
    })

    expect(result).toEqual(created)
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'rd',
        name: '研发域',
        parent: undefined,
        level: 1,
        path: expect.stringMatching(/^\/[0-9a-f-]+$/),
      }),
      expect.any(Object),
    )
  })

  it('creates a child department under an active parent', async () => {
    const parent = createDepartment()
    const child = createDepartment({
      id: '33cc721d-13ad-47c3-b675-d05928718c29',
      code: 'platform',
      name: '平台组',
      parentId: parent.id,
      path: `${parent.path}/33cc721d-13ad-47c3-b675-d05928718c29`,
      level: 2,
    })
    repository.findByCode.mockResolvedValue(null)
    repository.findActiveById.mockResolvedValue(parent)
    repository.create.mockResolvedValue(child)

    await service.create({
      code: 'platform',
      name: '平台组',
      parentId: parent.id,
    })

    expect(repository.findActiveById).toHaveBeenCalledWith(parent.id, expect.any(Object))
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        parent: {
          connect: {
            id: parent.id,
          },
        },
        level: 2,
      }),
      expect.any(Object),
    )
  })

  it('rejects duplicate code even when soft deleted', async () => {
    repository.findByCode.mockResolvedValue(createDepartment({ deletedAt: new Date() }))

    await expect(service.create({ code: 'rd', name: '研发域' })).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Department code already exists',
    })
  })

  it('rejects a missing parent department', async () => {
    repository.findByCode.mockResolvedValue(null)
    repository.findActiveById.mockResolvedValue(null)

    await expect(
      service.create({
        code: 'platform',
        name: '平台组',
        parentId: '33cc721d-13ad-47c3-b675-d05928718c29',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
      message: 'Department not found',
    })
  })

  it('rejects creation beyond maximum depth', async () => {
    repository.findByCode.mockResolvedValue(null)
    repository.findActiveById.mockResolvedValue(createDepartment({ level: DEPARTMENT_MAX_DEPTH }))

    await expect(
      service.create({
        code: 'too-deep',
        name: '过深部门',
        parentId: '73f945ad-8356-42f3-80e3-064e0c90db2f',
      }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'Department hierarchy exceeds maximum depth',
    })
  })

  it('lists departments with pagination, filters and keyword search', async () => {
    const department = createDepartment()
    repository.count.mockResolvedValue(1)
    repository.findMany.mockResolvedValue([department])

    const result = await service.list({
      page: 2,
      pageSize: 10,
      keyword: '研发',
      parentId: department.id,
      level: 2,
      isEnabled: true,
      sortBy: 'name',
      sortOrder: 'desc',
    })

    expect(result.pagination).toEqual({
      page: 2,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    })
    expect(repository.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        parentId: department.id,
        level: 2,
        isEnabled: true,
        OR: [
          { code: { contains: '研发', mode: 'insensitive' } },
          { name: { contains: '研发', mode: 'insensitive' } },
          { description: { contains: '研发', mode: 'insensitive' } },
        ],
      },
      orderBy: {
        name: 'desc',
      },
      skip: 10,
      take: 10,
    })
  })

  it('returns detail or not found', async () => {
    const department = createDepartment()
    repository.findActiveById.mockResolvedValueOnce(department).mockResolvedValueOnce(null)

    await expect(service.findById(department.id)).resolves.toEqual(department)
    await expect(service.findById(department.id)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })
  })

  it('updates a department with optimistic lock', async () => {
    const current = createDepartment()
    const updated = createDepartment({ name: '研发中心', version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(updated)
    repository.updateWithVersion.mockResolvedValue(1)

    const result = await service.update(current.id, {
      name: '研发中心',
      description: '',
      isEnabled: false,
      version: 1,
    })

    expect(result).toEqual(updated)
    expect(repository.updateWithVersion).toHaveBeenCalledWith(current.id, 1, {
      name: '研发中心',
      description: null,
      sortOrder: undefined,
      isEnabled: false,
    })
  })

  it('distinguishes update not found and version conflict', async () => {
    const current = createDepartment()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.update(current.id, { name: '不存在', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(current)
    repository.updateWithVersion.mockResolvedValue(0)
    await expect(service.update(current.id, { name: '旧版本', version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('moves a department to root and updates descendants in one transaction', async () => {
    const parent = createDepartment()
    const current = createDepartment({
      id: '33cc721d-13ad-47c3-b675-d05928718c29',
      code: 'platform',
      parentId: parent.id,
      path: `${parent.path}/33cc721d-13ad-47c3-b675-d05928718c29`,
      level: 2,
    })
    const descendant = createDepartment({
      id: '5f0e1988-07bf-4768-a26e-4f356748bb87',
      code: 'frontend',
      parentId: current.id,
      path: `${current.path}/5f0e1988-07bf-4768-a26e-4f356748bb87`,
      level: 3,
    })
    const moved = createDepartment({ ...current, parentId: null, path: `/${current.id}`, level: 1, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(moved)
    repository.findActiveDescendantsByPath.mockResolvedValue([descendant])
    repository.updateHierarchyWithVersion.mockResolvedValue(1)

    const result = await service.move(current.id, {
      parentId: null,
      version: 1,
    })

    expect(result).toEqual(moved)
    expect(databaseService.runInTransaction).toHaveBeenCalledTimes(1)
    expect(repository.updateHierarchyWithVersion).toHaveBeenCalledWith(
      current.id,
      1,
      {
        parentId: null,
        path: `/${current.id}`,
        level: 1,
      },
      expect.any(Object),
    )
    expect(repository.updateDescendantHierarchy).toHaveBeenCalledWith(
      descendant.id,
      {
        path: `/${current.id}/${descendant.id}`,
        level: 2,
      },
      expect.any(Object),
    )
  })

  it('moves a department under another parent', async () => {
    const current = createDepartment({ path: '/old/current', level: 2 })
    const parent = createDepartment({ id: '33cc721d-13ad-47c3-b675-d05928718c29', path: '/new-parent', level: 1 })
    const moved = createDepartment({ ...current, parentId: parent.id, path: `${parent.path}/${current.id}`, version: 2 })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(parent).mockResolvedValueOnce(moved)
    repository.findActiveDescendantsByPath.mockResolvedValue([])
    repository.updateHierarchyWithVersion.mockResolvedValue(1)

    await service.move(current.id, {
      parentId: parent.id,
      version: 1,
    })

    expect(repository.updateHierarchyWithVersion).toHaveBeenCalledWith(
      current.id,
      1,
      expect.objectContaining({
        parentId: parent.id,
        path: `${parent.path}/${current.id}`,
      }),
      expect.any(Object),
    )
  })

  it('rejects moving a department under itself or descendant', async () => {
    const current = createDepartment({ path: '/root/current' })
    const descendant = createDepartment({
      id: '33cc721d-13ad-47c3-b675-d05928718c29',
      parentId: current.id,
      path: `${current.path}/33cc721d-13ad-47c3-b675-d05928718c29`,
    })
    repository.findActiveById.mockResolvedValueOnce(current)
    await expect(service.move(current.id, { parentId: current.id, version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'Department cannot be its own parent',
    })

    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(descendant)
    await expect(service.move(current.id, { parentId: descendant.id, version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'Department cannot be moved under its descendant',
    })
  })

  it('rejects move when descendant depth would exceed maximum', async () => {
    const current = createDepartment({ path: '/root/current', level: 2 })
    const parent = createDepartment({ id: '33cc721d-13ad-47c3-b675-d05928718c29', path: '/deep', level: 9 })
    const descendant = createDepartment({
      id: '5f0e1988-07bf-4768-a26e-4f356748bb87',
      parentId: current.id,
      path: `${current.path}/5f0e1988-07bf-4768-a26e-4f356748bb87`,
      level: 4,
    })
    repository.findActiveById.mockResolvedValueOnce(current).mockResolvedValueOnce(parent)
    repository.findActiveDescendantsByPath.mockResolvedValue([descendant])

    await expect(service.move(current.id, { parentId: parent.id, version: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.BAD_REQUEST,
      message: 'Department hierarchy exceeds maximum depth',
    })
  })

  it('returns version conflict when move update fails', async () => {
    const current = createDepartment()
    repository.findActiveById.mockResolvedValue(current)
    repository.findActiveDescendantsByPath.mockResolvedValue([])
    repository.updateHierarchyWithVersion.mockResolvedValue(0)

    await expect(service.move(current.id, { parentId: null, version: 99 })).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('soft deletes a leaf department and rejects child departments', async () => {
    const current = createDepartment()
    repository.findActiveById.mockResolvedValue(current)
    repository.findActiveChildren.mockResolvedValueOnce([createDepartment({ parentId: current.id })])

    await expect(service.delete(current.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.CONFLICT,
      message: 'Department has active child departments',
    })

    repository.findActiveChildren.mockResolvedValueOnce([])
    repository.softDeleteWithVersion.mockResolvedValue(1)
    await expect(service.delete(current.id, 1)).resolves.toBeUndefined()
    expect(repository.softDeleteWithVersion).toHaveBeenCalledWith(current.id, 1)
  })

  it('distinguishes delete not found and version conflict', async () => {
    const current = createDepartment()
    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.delete(current.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })

    repository.findActiveById.mockResolvedValue(current)
    repository.findActiveChildren.mockResolvedValue([])
    repository.softDeleteWithVersion.mockResolvedValue(0)
    await expect(service.delete(current.id, 1)).rejects.toMatchObject({
      code: ERROR_CODES.VERSION_CONFLICT,
    })
  })

  it('builds sorted department tree without N+1 children queries and supports maxDepth', async () => {
    const root = createDepartment({ name: '根部门', sortOrder: 1 })
    const child = createDepartment({
      id: '33cc721d-13ad-47c3-b675-d05928718c29',
      name: '子部门',
      parentId: root.id,
      path: `${root.path}/33cc721d-13ad-47c3-b675-d05928718c29`,
      level: 2,
      sortOrder: 2,
    })
    const grandChild = createDepartment({
      id: '5f0e1988-07bf-4768-a26e-4f356748bb87',
      name: '孙部门',
      parentId: child.id,
      path: `${child.path}/5f0e1988-07bf-4768-a26e-4f356748bb87`,
      level: 3,
    })
    repository.findTreeCandidates.mockResolvedValue([root, child, grandChild])

    const result = await service.tree({ maxDepth: 2 })

    expect(result).toHaveLength(1)
    expect(result[0].children).toHaveLength(1)
    expect(result[0].children[0].children).toHaveLength(0)
    expect(repository.findTreeCandidates).toHaveBeenCalledTimes(1)
    expect(repository.findActiveChildren).not.toHaveBeenCalled()
  })

  it('supports rootId tree query and rejects missing rootId', async () => {
    const root = createDepartment()
    repository.findActiveById.mockResolvedValueOnce(root)
    repository.findTreeCandidates.mockResolvedValue([root])
    await expect(service.tree({ rootId: root.id })).resolves.toHaveLength(1)

    repository.findActiveById.mockResolvedValueOnce(null)
    await expect(service.tree({ rootId: root.id })).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })
  })

  it('returns an empty tree when there is no data', async () => {
    repository.findTreeCandidates.mockResolvedValue([])

    await expect(service.tree({})).resolves.toEqual([])
  })
})
