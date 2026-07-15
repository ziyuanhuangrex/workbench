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
  createdAt: Date
}

interface SearchFileResponse {
  packageFileId: string
  displayName: string | null
  sortOrder: number
  isRequired: boolean
  note: string | null
  fileAsset: {
    id: string
    name: string
    originalFilename: string
    extension: string
    mimeType: string
    status: string
    isEnabled: boolean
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
  businessStage: SummaryResponse
  product: ProductSummaryResponse
  materialType: SummaryResponse
  files: SearchFileResponse[]
  fileCount: number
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

    const items = records.map((record) => this.toResponse(record))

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

    const keywordConditions: Prisma.KnowledgePackageWhereInput[] = [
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
      {
        owner: {
          contains: trimmedKeyword,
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
                  contains: trimmedKeyword,
                  mode: 'insensitive',
                },
              },
              {
                note: {
                  contains: trimmedKeyword,
                  mode: 'insensitive',
                },
              },
              {
                fileAsset: {
                  deletedAt: null,
                  OR: [
                    {
                      name: {
                        contains: trimmedKeyword,
                        mode: 'insensitive',
                      },
                    },
                    {
                      originalFilename: {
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
                    {
                      versions: {
                        some: {
                          deletedAt: null,
                          isCurrent: true,
                          OR: [
                            {
                              originalFilename: {
                                contains: trimmedKeyword,
                                mode: 'insensitive',
                              },
                            },
                            {
                              changeLog: {
                                contains: trimmedKeyword,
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
    ]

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

  private toResponse(record: SearchKnowledgePackageRecord): SearchKnowledgePackageResponse {
    const files = record.packageFiles.map((packageFile) => {
      const currentVersion = packageFile.fileAsset.versions[0] ?? null

      return {
        packageFileId: packageFile.id,
        displayName: packageFile.displayName,
        sortOrder: packageFile.sortOrder,
        isRequired: packageFile.isRequired,
        note: packageFile.note,
        fileAsset: {
          id: packageFile.fileAsset.id,
          name: packageFile.fileAsset.name,
          originalFilename: packageFile.fileAsset.originalFilename,
          extension: packageFile.fileAsset.extension,
          mimeType: packageFile.fileAsset.mimeType,
          status: packageFile.fileAsset.status,
          isEnabled: packageFile.fileAsset.isEnabled,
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
              createdAt: currentVersion.createdAt,
            }
          : null,
      }
    })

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
