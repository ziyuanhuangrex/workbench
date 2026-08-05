import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { createPaginatedResponse, PaginatedResponse } from '../../common/response/pagination'
import { BackendLoggerService } from '../../infrastructure/logger/backend-logger.service'
import { SearchKnowledgePackagesQueryDto } from './dto/search-knowledge-packages-query.dto'
import { SearchKnowledgePackageRecord, SearchRepository } from './search.repository'

interface SummaryResponse {
  id: string
  code: string
  name: string
}

interface ProductSummaryResponse extends SummaryResponse {
  category: string
}

interface CurrentVersionResponse {
  id: string
  versionNumber: number
  originalFilename: string
  extension: string
  mimeType: string
  size: string
  checksum: string | null
  changeLog: string | null
  createdAt: Date
}

const KEYWORD_EQUIVALENTS = [
  ['截图', '截屏'],
] as const

function buildKeywordVariants(keyword: string): string[] {
  const variants = new Set([keyword])

  KEYWORD_EQUIVALENTS.forEach(([left, right]) => {
    if (keyword.includes(left)) variants.add(keyword.split(left).join(right))
    if (keyword.includes(right)) variants.add(keyword.split(right).join(left))
  })

  return Array.from(variants)
}

interface SearchFileResponse {
  packageFileId: string
  displayName: string | null
  sortOrder: number
  isRequired: boolean
  note: string | null
  tags: string[]
  fileAsset: {
    id: string
    name: string
    originalFilename: string
    extension: string
    mimeType: string
    status: string
    isEnabled: boolean
    description: string | null
    owner: string
    updatedAt: Date
  }
  currentVersion: CurrentVersionResponse | null
}

export interface SearchKnowledgePackageResponse {
  id: string
  code: string
  name: string
  description: string | null
  owner: string
  status: string
  sortOrder: number
  isEnabled: boolean
  createdAt: Date
  updatedAt: Date
  version: number
  businessScene: SummaryResponse
  businessStage: SummaryResponse | null
  product: ProductSummaryResponse
  materialType: SummaryResponse | null
  files: SearchFileResponse[]
  fileCount: number
  matchedFiles: Array<{
    packageFileId: string
    displayName: string
    searchTitle: string | null
    currentFileName: string
    currentFileExtension: string
    currentFileMimeType: string
    assetDisplayTitle: string
    /** @deprecated Use currentFileName. */
    actualFileName: string
    matchFields: string[]
  }>
}

@Injectable()
export class SearchService {
  constructor(
    private readonly searchRepository: SearchRepository,
    private readonly logger: BackendLoggerService,
  ) {}

  async searchKnowledgePackages(
    query: SearchKnowledgePackagesQueryDto,
  ): Promise<PaginatedResponse<SearchKnowledgePackageResponse>> {
    const where = this.buildWhere(query)
    const total = await this.searchRepository.countKnowledgePackages(where)
    const records = await this.searchRepository.findKnowledgePackages({
      where,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    })

    const items = records.map((record) => this.toResponse(record, query.keyword?.trim()))

    this.logger.log(
      `Knowledge package search completed: keywordPresent=${Boolean(query.keyword?.trim())}, filters=${this.countFilters(
        query,
      )}, page=${query.page}, pageSize=${query.pageSize}, returned=${items.length}, total=${total}`,
      'Search',
    )

    return createPaginatedResponse(items, query.page, query.pageSize, total)
  }

  private buildWhere(query: SearchKnowledgePackagesQueryDto): Prisma.KnowledgePackageWhereInput {
    const trimmedKeyword = query.keyword?.trim()
    const where: Prisma.KnowledgePackageWhereInput = {
      deletedAt: null,
    }

    if (query.businessSceneId) {
      where.businessSceneId = query.businessSceneId
    }

    if (query.businessStageId) {
      where.businessStageId = query.businessStageId
    }

    if (query.productId) {
      where.productId = query.productId
    }

    if (query.materialTypeId) {
      where.materialTypeId = query.materialTypeId
    }

    if (query.packageStatus) {
      where.status = query.packageStatus
    }

    if (query.packageIsEnabled !== undefined) {
      where.isEnabled = query.packageIsEnabled
    }

    const effectiveFileWhere = this.buildEffectivePackageFileWhere(query)

    if (query.hasFiles === true) {
      where.packageFiles = {
        some: effectiveFileWhere,
      }
    }

    if (query.hasFiles === false) {
      where.packageFiles = {
        none: effectiveFileWhere,
      }
    }

    if ((query.fileStatus || query.fileIsEnabled !== undefined) && query.hasFiles === undefined) {
      where.packageFiles = {
        some: effectiveFileWhere,
      }
    }

    if (!trimmedKeyword) {
      return where
    }

    const keywordConditions = buildKeywordVariants(trimmedKeyword).flatMap((keywordVariant) => [
      {
        code: {
          contains: keywordVariant,
          mode: 'insensitive',
        },
      },
      {
        name: {
          contains: keywordVariant,
          mode: 'insensitive',
        },
      },
      {
        description: {
          contains: keywordVariant,
          mode: 'insensitive',
        },
      },
      {
        owner: {
          contains: keywordVariant,
          mode: 'insensitive',
        },
      },
      {
        packageFiles: {
          some: {
            deletedAt: null,
            OR: [
              {
                displayName: {
                  contains: keywordVariant,
                  mode: 'insensitive',
                },
              },
              {
                note: {
                  contains: keywordVariant,
                  mode: 'insensitive',
                },
              },
              {
                tagSearchText: {
                  contains: keywordVariant,
                  mode: 'insensitive',
                },
              },
              {
                fileAsset: {
                  deletedAt: null,
                  OR: [
                    {
                      originalFilename: {
                        contains: keywordVariant,
                        mode: 'insensitive',
                      },
                    },
                    {
                      description: {
                        contains: keywordVariant,
                        mode: 'insensitive',
                      },
                    },
                    {
                      versions: {
                        some: {
                          deletedAt: null,
                          isCurrent: true,
                          OR: [
                            {
                              originalFilename: {
                                contains: keywordVariant,
                                mode: 'insensitive',
                              },
                            },
                            {
                              changeLog: {
                                contains: keywordVariant,
                                mode: 'insensitive',
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    ] satisfies Prisma.KnowledgePackageWhereInput[])

    where.AND = [
      {
        OR: keywordConditions,
      },
    ]

    return where
  }

  private buildEffectivePackageFileWhere(
    query: SearchKnowledgePackagesQueryDto,
  ): Prisma.PackageFileWhereInput {
    const fileAssetWhere: Prisma.FileAssetWhereInput = {
      deletedAt: null,
    }

    if (query.fileStatus) {
      fileAssetWhere.status = query.fileStatus
    }

    if (query.fileIsEnabled !== undefined) {
      fileAssetWhere.isEnabled = query.fileIsEnabled
    }

    return {
      deletedAt: null,
      fileAsset: fileAssetWhere,
    }
  }

  private toResponse(record: SearchKnowledgePackageRecord, keyword?: string): SearchKnowledgePackageResponse {
    const files = record.packageFiles.map((packageFile) => {
      const currentVersion = packageFile.fileAsset.versions[0] ?? null

      return {
        packageFileId: packageFile.id,
        displayName: packageFile.displayName,
        sortOrder: packageFile.sortOrder,
        isRequired: packageFile.isRequired,
        note: packageFile.note,
        tags: packageFile.tags,
        fileAsset: {
          id: packageFile.fileAsset.id,
          name: packageFile.fileAsset.name,
          originalFilename: packageFile.fileAsset.originalFilename,
          extension: packageFile.fileAsset.extension,
          mimeType: packageFile.fileAsset.mimeType,
          status: packageFile.fileAsset.status,
          isEnabled: packageFile.fileAsset.isEnabled,
          description: packageFile.fileAsset.description,
          owner: packageFile.fileAsset.owner,
          updatedAt: packageFile.fileAsset.updatedAt,
        },
        currentVersion: currentVersion
          ? {
              id: currentVersion.id,
              versionNumber: currentVersion.versionNumber,
              originalFilename: currentVersion.originalFilename,
              extension: currentVersion.extension,
              mimeType: currentVersion.mimeType,
              size: currentVersion.size.toString(),
              checksum: currentVersion.checksum,
              changeLog: currentVersion.changeLog,
              createdAt: currentVersion.createdAt,
            }
          : null,
      }
    })

    const normalizedKeywordVariants = keyword
      ? buildKeywordVariants(keyword).map((variant) => variant.toLocaleLowerCase())
      : []
    const matchesKeyword = (value: unknown) => normalizedKeywordVariants.some((variant) =>
      String(value ?? '').toLocaleLowerCase().includes(variant),
    )
    const matchedFiles = normalizedKeywordVariants.length > 0
      ? Array.from(new Map(files.flatMap((file) => {
          const currentFileName = file.currentVersion?.originalFilename || file.fileAsset.originalFilename
          const currentFileExtension = file.currentVersion?.extension || file.fileAsset.extension
          const currentFileMimeType = file.currentVersion?.mimeType || file.fileAsset.mimeType
          const matchFields = [
            [file.displayName, '检索标题'],
            [file.note, '检索描述'],
            [file.fileAsset.originalFilename, '初始上传文件名'],
            [file.fileAsset.description, '文件资产描述'],
            [file.currentVersion?.originalFilename, '当前版本文件名'],
            [file.currentVersion?.changeLog, '版本说明'],
          ]
            .filter(([value]) => matchesKeyword(value))
            .map(([, label]) => String(label))
          if (file.tags.some((tag) => matchesKeyword(tag))) matchFields.push('检索标签')
          return matchFields.length > 0
            ? [[file.packageFileId, {
                packageFileId: file.packageFileId,
                displayName: file.displayName ?? currentFileName,
                searchTitle: file.displayName,
                currentFileName,
                currentFileExtension,
                currentFileMimeType,
                assetDisplayTitle: file.fileAsset.name,
                actualFileName: currentFileName,
                matchFields,
              }] as const]
            : []
        })).values())
      : []

    return {
      id: record.id,
      code: record.code,
      name: record.name,
      description: record.description,
      owner: record.owner,
      status: record.status,
      sortOrder: record.sortOrder,
      isEnabled: record.isEnabled,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
      businessScene: record.businessScene,
      businessStage: record.businessStage,
      product: record.product,
      materialType: record.materialType,
      files,
      fileCount: files.length,
      matchedFiles,
    }
  }

  private countFilters(query: SearchKnowledgePackagesQueryDto): number {
    return [
      query.businessSceneId,
      query.businessStageId,
      query.productId,
      query.materialTypeId,
      query.packageStatus,
      query.packageIsEnabled,
      query.fileStatus,
      query.fileIsEnabled,
      query.hasFiles,
    ].filter((value) => value !== undefined && value !== '').length
  }
}
