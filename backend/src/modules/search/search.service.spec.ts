import { getTotalPages } from '../../common/response/pagination'
import { SearchKnowledgePackageRecord, SearchRepository } from './search.repository'
import { SearchService } from './search.service'

const ids = {
  packageId: '6dbdc1d2-8ef8-4e49-8e4d-e87805e16a1e',
  businessSceneId: 'd8cf57b8-64e8-46a4-8099-49d0eda16f08',
  businessStageId: 'a6f21948-2978-4412-b3a8-305413de09c9',
  productId: '31097b20-4038-41c0-bbd6-4507f6f1d390',
  materialTypeId: '63e31765-e56d-4984-a3b6-5fcf2a5736f5',
  packageFileId: 'c0feb827-9963-45d1-8844-169517b7bc2a',
  fileAssetId: 'f6a20f62-2807-4e42-bc39-6432eb0bf78f',
  currentVersionId: 'cefa581b-2977-44ad-bfd7-2011655628e5',
}

function createRecord(
  overrides: Partial<SearchKnowledgePackageRecord> = {},
  options: { withCurrentVersion?: boolean; withFiles?: boolean } = { withCurrentVersion: true, withFiles: true },
): SearchKnowledgePackageRecord {
  const now = new Date('2026-07-15T00:00:00.000Z')

  return {
    id: ids.packageId,
    code: 'qianfan-package',
    name: '千帆知识包',
    description: '千帆方案资料',
    owner: '解决方案组',
    status: 'ACTIVE',
    sortOrder: 10,
    isEnabled: true,
    createdAt: now,
    updatedAt: now,
    version: 1,
    businessScene: {
      id: ids.businessSceneId,
      code: 'research',
      name: '研发域',
    },
    businessStage: {
      id: ids.businessStageId,
      code: 'solution',
      name: '方案设计',
    },
    product: {
      id: ids.productId,
      code: 'qianfan',
      name: '千帆大模型平台',
      category: 'AI',
    },
    materialType: {
      id: ids.materialTypeId,
      code: 'ppt',
      name: 'PPT材料',
    },
    packageFiles:
      options.withFiles === false
        ? []
        : [
            {
              id: ids.packageFileId,
              displayName: '千帆方案介绍',
              sortOrder: 20,
              isRequired: true,
              note: '售前必备',
              tags: ['方案', '售前'],
              fileAsset: {
                id: ids.fileAssetId,
                name: '千帆方案介绍',
                originalFilename: '千帆方案介绍.pdf',
                extension: 'pdf',
                mimeType: 'application/pdf',
                status: 'ACTIVE',
                isEnabled: true,
                description: '客户方案说明',
                owner: '解决方案组',
                updatedAt: now,
                versions:
                  options.withCurrentVersion === false
                    ? []
                    : [
                        {
                          id: ids.currentVersionId,
                          versionNumber: 2,
                          originalFilename: '千帆方案介绍-v2.pdf',
                          extension: 'pdf',
                          mimeType: 'application/pdf',
                          size: 9007199254740993n,
                          checksum: null,
                          changeLog: '第二版客户方案',
                          createdAt: now,
                        },
                      ],
              },
            },
          ],
    ...overrides,
  }
}

describe('SearchService', () => {
  let repository: jest.Mocked<SearchRepository>
  let logger: { log: jest.Mock }
  let service: SearchService

  beforeEach(() => {
    repository = {
      countKnowledgePackages: jest.fn(),
      findKnowledgePackages: jest.fn(),
    } as unknown as jest.Mocked<SearchRepository>
    logger = {
      log: jest.fn(),
    }
    service = new SearchService(repository, logger as never)
  })

  it('searches without filters and excludes soft deleted packages by default', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord()])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({
      deletedAt: null,
    })
  })

  it('searches by businessSceneId only', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      businessSceneId: ids.businessSceneId,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({
      deletedAt: null,
      businessSceneId: ids.businessSceneId,
    })
  })

  it('uses AND filters for multiple dimensions', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      businessSceneId: ids.businessSceneId,
      businessStageId: ids.businessStageId,
      productId: ids.productId,
      materialTypeId: ids.materialTypeId,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({
      deletedAt: null,
      businessSceneId: ids.businessSceneId,
      businessStageId: ids.businessStageId,
      productId: ids.productId,
      materialTypeId: ids.materialTypeId,
    })
  })

  it('builds keyword OR conditions across package, package file, file asset and current version fields', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '  千帆  ',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    const where = repository.countKnowledgePackages.mock.calls[0][0]
    expect(where.AND).toEqual([
      {
        OR: expect.arrayContaining([
          { code: { contains: '千帆', mode: 'insensitive' } },
          { name: { contains: '千帆', mode: 'insensitive' } },
          { description: { contains: '千帆', mode: 'insensitive' } },
          { owner: { contains: '千帆', mode: 'insensitive' } },
          expect.objectContaining({
            packageFiles: expect.objectContaining({
              some: expect.objectContaining({
                deletedAt: null,
                OR: expect.any(Array),
              }),
            }),
          }),
        ]),
      },
    ])
    const andConditions = where.AND as Array<{ OR: Array<Record<string, unknown>> }>
    const packageFileCondition = andConditions[0].OR.find((entry) => 'packageFiles' in entry)
    expect(packageFileCondition).toEqual(expect.objectContaining({
      packageFiles: expect.objectContaining({
        some: expect.objectContaining({
          OR: expect.arrayContaining([{ tagSearchText: { contains: '千帆', mode: 'insensitive' } }]),
        }),
      }),
    }))
  })

  it('treats blank keyword as not provided', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '   ',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({ deletedAt: null })
  })

  it('does not treat a stale FileAsset display title as a default file-name match', async () => {
    const record = createRecord()
    record.packageFiles[0].fileAsset.name = '截屏2026-07-20 14.20.43.png'
    record.packageFiles[0].fileAsset.originalFilename = 'stage38_upload_test_v2.pdf'
    record.packageFiles[0].fileAsset.versions[0].originalFilename = 'stage38_upload_test_v2.pdf'
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([record])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '截屏',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    const where = repository.countKnowledgePackages.mock.calls[0][0]
    const serializedWhere = JSON.parse(JSON.stringify(where)) as {
      AND: Array<{ OR: Array<{ packageFiles?: { some?: { OR?: Array<{ fileAsset?: { OR?: Array<Record<string, unknown>> } }> } } }> }>
    }
    const fileAssetConditions = serializedWhere.AND[0].OR
      .flatMap((condition) => condition.packageFiles?.some?.OR ?? [])
      .flatMap((condition) => condition.fileAsset?.OR ?? [])
    expect(fileAssetConditions.some((condition) => 'name' in condition)).toBe(false)
    expect(result.items[0].matchedFiles).toEqual([])
  })

  it('matches and summarizes the canonical current FileVersion filename and type', async () => {
    const record = createRecord()
    record.packageFiles[0].fileAsset.name = '截屏2026-07-20 14.20.43.png'
    record.packageFiles[0].fileAsset.originalFilename = 'stage38_upload_test_v1.pdf'
    record.packageFiles[0].fileAsset.versions[0].originalFilename = 'stage38_upload_test_v2.pdf'
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([record])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: 'stage38_upload_test_v2',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].matchedFiles).toEqual([
      expect.objectContaining({
        packageFileId: ids.packageFileId,
        searchTitle: '千帆方案介绍',
        currentFileName: 'stage38_upload_test_v2.pdf',
        currentFileExtension: 'pdf',
        currentFileMimeType: 'application/pdf',
        assetDisplayTitle: '截屏2026-07-20 14.20.43.png',
        matchFields: ['当前版本文件名'],
      }),
    ])
  })

  it('deduplicates the same PackageFile in the matched-file explanation', async () => {
    const record = createRecord()
    record.packageFiles.push(record.packageFiles[0])
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([record])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '方案',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].matchedFiles).toHaveLength(1)
    expect(result.items[0].matchedFiles[0].packageFileId).toBe(ids.packageFileId)
  })

  it('never mixes a matched file from another returned knowledge package', async () => {
    const firstRecord = createRecord({ id: '0d77e4be-f0be-45ba-9bc7-da20047dfd3f' })
    firstRecord.packageFiles[0].id = '9963bb75-e7de-4cd9-955a-acde841757eb'
    firstRecord.packageFiles[0].fileAsset.id = 'd951ee51-76d8-4c55-88c7-ae93c50d12c7'
    firstRecord.packageFiles[0].fileAsset.name = '甲知识包文件.pdf'

    const secondRecord = createRecord({ id: 'cece63bd-3026-437e-b216-fb6ace61577f' })
    secondRecord.packageFiles[0].id = '46ac85a3-a90b-4eef-a4b4-a7b95cf3c87f'
    secondRecord.packageFiles[0].fileAsset.id = '45b435fe-cec5-42a7-a7d0-b394e470ff29'
    secondRecord.packageFiles[0].fileAsset.name = '乙知识包截屏.png'
    secondRecord.packageFiles[0].fileAsset.versions[0].originalFilename = '乙知识包截屏.png'

    repository.countKnowledgePackages.mockResolvedValue(2)
    repository.findKnowledgePackages.mockResolvedValue([firstRecord, secondRecord])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '截屏',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].matchedFiles).toEqual([])
    expect(result.items[1].matchedFiles).toEqual([
      expect.objectContaining({
        packageFileId: '46ac85a3-a90b-4eef-a4b4-a7b95cf3c87f',
        currentFileName: '乙知识包截屏.png',
      }),
    ])
  })

  it('applies package status and enabled filters', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      packageStatus: 'ACTIVE',
      packageIsEnabled: false,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({
      deletedAt: null,
      status: 'ACTIVE',
      isEnabled: false,
    })
  })

  it('applies file status and enabled filters through valid package files', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      fileStatus: 'ACTIVE',
      fileIsEnabled: true,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledWith({
      deletedAt: null,
      packageFiles: {
        some: {
          deletedAt: null,
          fileAsset: {
            deletedAt: null,
            status: 'ACTIVE',
            isEnabled: true,
          },
        },
      },
    })
  })

  it('supports hasFiles=true and hasFiles=false', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      hasFiles: true,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenLastCalledWith({
      deletedAt: null,
      packageFiles: {
        some: {
          deletedAt: null,
          fileAsset: {
            deletedAt: null,
          },
        },
      },
    })

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      hasFiles: false,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenLastCalledWith({
      deletedAt: null,
      packageFiles: {
        none: {
          deletedAt: null,
          fileAsset: {
            deletedAt: null,
          },
        },
      },
    })
  })

  it('maps response without storageKey and with current version size as string', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord()])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].files[0].currentVersion?.size).toBe('9007199254740993')
    expect(result.items[0].files[0].currentVersion).not.toHaveProperty('storageKey')
    expect(result.items[0].files[0].fileAsset).not.toHaveProperty('storageKey')
  })

  it('returns the matching file and reason for relationship metadata keywords', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord()])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: '方案',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].matchedFiles).toEqual([
      expect.objectContaining({
        packageFileId: ids.packageFileId,
        matchFields: expect.arrayContaining(['检索标题', '初始上传文件名', '当前版本文件名', '检索标签']),
      }),
    ])
  })

  it('returns currentVersion as null when no active current version exists', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord({}, { withCurrentVersion: false, withFiles: true })])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].files[0].currentVersion).toBeNull()
  })

  it('computes fileCount from returned effective files', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord()])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items[0].fileCount).toBe(1)
  })

  it('returns empty pagination instead of throwing when no result exists', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    const result = await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(result.items).toEqual([])
    expect(result.pagination.total).toBe(0)
    expect(result.pagination.totalPages).toBe(getTotalPages(0, 20))
  })

  it('passes whitelist sort fields to repository orderBy', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 2,
      pageSize: 10,
      sortBy: 'name',
      sortOrder: 'asc',
    })

    expect(repository.findKnowledgePackages).toHaveBeenCalledWith({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      skip: 10,
      take: 10,
    })
  })

  it('uses repository once for count and once for paged records to avoid obvious N+1 access', async () => {
    repository.countKnowledgePackages.mockResolvedValue(1)
    repository.findKnowledgePackages.mockResolvedValue([createRecord()])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(repository.countKnowledgePackages).toHaveBeenCalledTimes(1)
    expect(repository.findKnowledgePackages).toHaveBeenCalledTimes(1)
  })

  it('does not log raw keyword text', async () => {
    repository.countKnowledgePackages.mockResolvedValue(0)
    repository.findKnowledgePackages.mockResolvedValue([])

    await service.searchKnowledgePackages({
      page: 1,
      pageSize: 20,
      keyword: 'SensitiveKeyword',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(logger.log.mock.calls[0][0]).toContain('keywordPresent=true')
    expect(logger.log.mock.calls[0][0]).not.toContain('SensitiveKeyword')
  })
})
