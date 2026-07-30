import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { Readable } from 'node:stream'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { AuthUserRepository } from '../src/modules/auth/auth-user.repository'
import { ALL_PERMISSION_CODES } from '../src/modules/authorization/permission-catalog'
import { EffectivePermissionService } from '../src/modules/authorization/effective-permission.service'
import { FileAssetAccessService } from '../src/modules/file-asset/file-asset-access.service'

const AUTHENTICATED_TEST_USER = 'dev-system-admin'
const FILE_ASSET_ID = '22222222-2222-4222-8222-222222222222'
const FILE_VERSION_ID = '33333333-3333-4333-8333-333333333333'

describe('FileAsset preview API e2e', () => {
  let app: INestApplication
  const accessService = {
    preparePreview: jest.fn(async () => createDescriptor('application/pdf', 'inline; filename="preview.pdf"', '%PDF-1.7 current')),
    prepareVersionPreview: jest.fn(async () => createDescriptor('application/pdf', 'inline; filename="history.pdf"', '%PDF-1.7 history')),
    prepareDownload: jest.fn(async () => createDescriptor(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'attachment; filename="source.docx"',
      'original office content',
    )),
    prepareVersionDownload: jest.fn(),
    logStreamFailure: jest.fn(),
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FileAssetAccessService)
      .useValue(accessService)
      .overrideProvider(AuthUserRepository)
      .useValue({
        findByUsername: jest.fn(async (username: string) => username === AUTHENTICATED_TEST_USER ? {
          id: '11111111-1111-4111-8111-111111111111',
          externalId: null,
          username,
          displayName: 'Dev System Admin',
          departmentId: null,
          userType: 'INTERNAL',
          status: 'ACTIVE',
          isSystem: true,
          deletedAt: null,
        } : null),
        findByExternalId: jest.fn(async () => null),
      })
      .overrideProvider(EffectivePermissionService)
      .useValue({ getEffectivePermissions: jest.fn(async () => new Set(ALL_PERMISSION_CODES)) })
      .compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => app.close())

  beforeEach(() => jest.clearAllMocks())

  it('returns current and historical Office previews as inline PDF', async () => {
    const current = await request(app.getHttpServer())
      .get(`/api/v1/file-assets/${FILE_ASSET_ID}/preview`)
      .set('x-dev-user', AUTHENTICATED_TEST_USER)
      .expect(200)
    expect(current.headers['content-type']).toMatch(/^application\/pdf/)
    expect(current.headers['content-disposition']).toContain('inline')
    expect(accessService.preparePreview).toHaveBeenCalledWith(FILE_ASSET_ID, expect.objectContaining({ username: AUTHENTICATED_TEST_USER }), expect.any(String))

    const historical = await request(app.getHttpServer())
      .get(`/api/v1/file-assets/${FILE_ASSET_ID}/versions/${FILE_VERSION_ID}/preview`)
      .set('x-dev-user', AUTHENTICATED_TEST_USER)
      .expect(200)
    expect(historical.headers['content-type']).toMatch(/^application\/pdf/)
    expect(accessService.prepareVersionPreview).toHaveBeenCalledWith(
      FILE_ASSET_ID, FILE_VERSION_ID, expect.objectContaining({ username: AUTHENTICATED_TEST_USER }), expect.any(String),
    )
  })

  it('keeps Office download as the original attachment and requires authentication', async () => {
    const download = await request(app.getHttpServer())
      .get(`/api/v1/file-assets/${FILE_ASSET_ID}/download`)
      .set('x-dev-user', AUTHENTICATED_TEST_USER)
      .expect(200)
    expect(download.headers['content-type']).toContain('wordprocessingml.document')
    expect(download.headers['content-disposition']).toContain('attachment')
    expect(accessService.prepareDownload).toHaveBeenCalledTimes(1)

    await request(app.getHttpServer()).get(`/api/v1/file-assets/${FILE_ASSET_ID}/preview`).expect(401)
  })
})

function createDescriptor(mimeType: string, disposition: string, body: string) {
  const now = new Date()
  const buffer = Buffer.from(body)
  return {
    stream: Readable.from([buffer]),
    headers: {
      'Content-Type': mimeType,
      'Content-Length': buffer.length,
      'Content-Disposition': disposition,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
    fileAsset: {
      id: FILE_ASSET_ID, name: 'source', originalFilename: 'source.docx', extension: 'docx', mimeType,
      size: buffer.length, storageType: 'LOCAL', storageKey: 'hidden', checksum: null, status: 'ACTIVE',
      owner: 'owner', description: null, isEnabled: true, createdAt: now, updatedAt: now, deletedAt: null, version: 1,
    },
    fileVersion: {
      id: FILE_VERSION_ID, fileAssetId: FILE_ASSET_ID, versionNumber: 1, originalFilename: 'source.docx', extension: 'docx', mimeType,
      size: BigInt(buffer.length), storageType: 'LOCAL', storageKey: 'hidden', checksum: null, changeLog: null,
      isCurrent: true, createdBy: 'tester', createdAt: now, updatedAt: now, deletedAt: null, version: 1,
    },
  }
}
