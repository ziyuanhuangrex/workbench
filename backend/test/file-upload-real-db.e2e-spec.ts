import { PrismaClient } from '@prisma/client'
import { randomUUID } from 'crypto'
import { DatabaseService } from '../src/infrastructure/database/database.service'
import { BackendLoggerService } from '../src/infrastructure/logger/backend-logger.service'
import { AppConfigService } from '../src/config/app-config.service'
import { FileUploadRepository } from '../src/modules/file-upload/file-upload.repository'

const databaseUrl = process.env.DATABASE_URL
const describeIfDatabase = databaseUrl ? describe : describe.skip

const logger = {
  warn: jest.fn(),
  error: jest.fn(),
} as unknown as BackendLoggerService

const appConfig = {
  database: {
    url: databaseUrl,
  },
} as AppConfigService

function uuid(): string {
  return randomUUID()
}

describeIfDatabase('FileUploadRepository real database e2e', () => {
  let database: DatabaseService
  let repository: FileUploadRepository
  const prefix = `stage38c_${randomUUID().replace(/-/g, '').slice(0, 12)}`

  beforeAll(async () => {
    database = new DatabaseService(appConfig, logger)
    await database.onModuleInit()
    repository = new FileUploadRepository(database)
  })

  afterAll(async () => {
    await cleanup(database, prefix)
    await database.onModuleDestroy()
  })

  it('creates v1/v2/v3 for one FileAsset while keeping PackageFile binding stable', async () => {
    const scene = await database.businessScene.create({
      data: { code: `${prefix}_scene`, name: 'Stage 38C Scene' },
    })
    const stage = await database.businessStage.create({
      data: { code: `${prefix}_stage`, name: 'Stage 38C Stage' },
    })
    const product = await database.product.create({
      data: { code: `${prefix}_product`, name: 'Stage 38C Product', category: 'test' },
    })
    const materialType = await database.materialType.create({
      data: { code: `${prefix}_material`, name: 'Stage 38C Material' },
    })
    const knowledgePackage = await database.knowledgePackage.create({
      data: {
        code: `${prefix}_pkg`,
        name: 'Stage 38C Package',
        owner: 'Stage 38C',
        status: 'PUBLISHED',
        businessSceneId: scene.id,
        businessStageId: stage.id,
        productId: product.id,
        materialTypeId: materialType.id,
      },
    })

    const initialSession = await database.uploadSession.create({
      data: createUploadSessionInput(prefix, 'v1', null),
    })
    const initialResult = await repository.completeSession(initialSession.id, {
      name: 'Stage 38C Upload',
      owner: 'Stage 38C',
      createdBy: 'stage38c-user',
    })
    const packageFile = await database.packageFile.create({
      data: {
        knowledgePackageId: knowledgePackage.id,
        fileAssetId: initialResult.fileAsset.id,
        displayName: 'Stage 38C Bound File',
        sortOrder: 1,
        createdBy: 'stage38c-user',
      },
    })

    const secondSession = await database.uploadSession.create({
      data: createUploadSessionInput(prefix, 'v2', initialResult.fileAsset.id),
    })
    const secondResult = await repository.completeSession(secondSession.id, {
      name: 'Stage 38C Upload',
      owner: 'Stage 38C',
      createdBy: 'stage38c-user',
    })

    const thirdSession = await database.uploadSession.create({
      data: createUploadSessionInput(prefix, 'v3', initialResult.fileAsset.id),
    })
    const thirdResult = await repository.completeSession(thirdSession.id, {
      name: 'Stage 38C Upload',
      owner: 'Stage 38C',
      createdBy: 'stage38c-user',
    })

    const versions = await database.fileVersion.findMany({
      where: { fileAssetId: initialResult.fileAsset.id, deletedAt: null },
      orderBy: { versionNumber: 'asc' },
    })
    const packageFiles = await database.packageFile.findMany({
      where: { knowledgePackageId: knowledgePackage.id, deletedAt: null },
    })

    expect(initialResult.fileVersion.versionNumber).toBe(1)
    expect(secondResult.fileAsset.id).toBe(initialResult.fileAsset.id)
    expect(secondResult.fileVersion.versionNumber).toBe(2)
    expect(thirdResult.fileAsset.id).toBe(initialResult.fileAsset.id)
    expect(thirdResult.fileVersion.versionNumber).toBe(3)
    expect(versions.map((version) => version.versionNumber)).toEqual([1, 2, 3])
    expect(versions.filter((version) => version.isCurrent).map((version) => version.versionNumber)).toEqual([3])
    expect(packageFiles).toHaveLength(1)
    expect(packageFiles[0].id).toBe(packageFile.id)
    expect(packageFiles[0].fileAssetId).toBe(initialResult.fileAsset.id)
  })

  it('creates an independent v1 asset for an explicit CREATE_NEW session and completes idempotently', async () => {
    const duplicateFilename = `${prefix}-duplicate.docx`
    const originalSession = await database.uploadSession.create({
      data: {
        ...createUploadSessionInput(prefix, 'duplicate-original', null),
        originalFilename: duplicateFilename,
        extension: 'docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
    })
    const originalResult = await repository.completeSession(originalSession.id, {
      name: 'Stage 61C Original',
      owner: 'Stage 61C',
      createdBy: 'stage61c-user',
    })

    const overrideSession = await database.uploadSession.create({
      data: {
        ...createUploadSessionInput(prefix, 'duplicate-override', null),
        originalFilename: duplicateFilename,
        extension: 'docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        duplicateResolution: 'CREATE_NEW',
      },
    })
    const overrideResult = await repository.completeSession(overrideSession.id, {
      name: 'Stage 61C Override',
      owner: 'Stage 61C',
      createdBy: 'stage61c-user',
    })
    const repeatedResult = await repository.completeSession(overrideSession.id, {
      name: 'Stage 61C Override',
      owner: 'Stage 61C',
      createdBy: 'stage61c-user',
    })

    const assets = await database.fileAsset.findMany({
      where: { storageKey: { startsWith: `stage38c/${prefix}/duplicate-` } },
      orderBy: { createdAt: 'asc' },
    })
    const versions = await database.fileVersion.findMany({
      where: { storageKey: { startsWith: `stage38c/${prefix}/duplicate-` } },
      orderBy: { createdAt: 'asc' },
    })

    expect(overrideResult.fileAsset.id).not.toBe(originalResult.fileAsset.id)
    expect(overrideResult.fileVersion.versionNumber).toBe(1)
    expect(repeatedResult.fileAsset.id).toBe(overrideResult.fileAsset.id)
    expect(repeatedResult.fileVersion.id).toBe(overrideResult.fileVersion.id)
    expect(assets).toHaveLength(2)
    expect(versions).toHaveLength(2)
    expect(versions.every((version) => version.versionNumber === 1 && version.isCurrent)).toBe(true)
  })
})

function createUploadSessionInput(prefix: string, versionLabel: string, targetFileAssetId: string | null) {
  return {
    uploaderId: uuid(),
    targetFileAssetId,
    originalFilename: `stage-38c-${versionLabel}.pdf`,
    displayName: 'Stage 38C Upload',
    description: 'Stage 38C real database E2E fixture',
    changeLog: versionLabel === 'v1' ? null : `Upload ${versionLabel}`,
    extension: 'pdf',
    mimeType: 'application/pdf',
    expectedSize: 4,
    actualSize: 4,
    checksum: `${prefix}-${versionLabel}-checksum`,
    status: 'UPLOADING',
    storageType: 'LOCAL',
    storageKey: `stage38c/${prefix}/${versionLabel}.pdf`,
    expiresAt: new Date(Date.now() + 60_000),
  }
}

async function cleanup(database: PrismaClient, prefix: string): Promise<void> {
  await database.packageFile.deleteMany({ where: { displayName: { startsWith: 'Stage 38C' } } })
  await database.uploadSession.deleteMany({ where: { storageKey: { startsWith: `stage38c/${prefix}/` } } })
  await database.fileAccessLog.deleteMany({ where: { fileAsset: { storageKey: { startsWith: `stage38c/${prefix}/` } } } })
  await database.fileVersion.deleteMany({ where: { storageKey: { startsWith: `stage38c/${prefix}/` } } })
  await database.fileAsset.deleteMany({ where: { storageKey: { startsWith: `stage38c/${prefix}/` } } })
  await database.knowledgePackage.deleteMany({ where: { code: `${prefix}_pkg` } })
  await database.materialType.deleteMany({ where: { code: `${prefix}_material` } })
  await database.product.deleteMany({ where: { code: `${prefix}_product` } })
  await database.businessStage.deleteMany({ where: { code: `${prefix}_stage` } })
  await database.businessScene.deleteMany({ where: { code: `${prefix}_scene` } })
}
