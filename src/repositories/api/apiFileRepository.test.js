import assert from 'node:assert/strict'
import test from 'node:test'
import { apiClient } from '../../services/apiClient.js'
import { apiFileRepository, createFileAssetApiRepository } from './apiFileRepository.js'

test('default API repository sends FileAsset soft-delete requests', async () => {
  const originalDelete = apiClient.delete
  const calls = []
  apiClient.delete = (path) => {
    calls.push(path)
    return Promise.resolve({ id: 'asset-delete' })
  }

  try {
    const response = await apiFileRepository.deleteFileAsset({ id: 'asset-delete' }, 3)

    assert.equal(response.success, true)
    assert.deepEqual(calls, ['/file-assets/asset-delete?version=3'])
  } finally {
    apiClient.delete = originalDelete
  }
})

test('lists FileAsset records through unified apiClient with pagination and search', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      get(path) {
        calls.push(path)
        return Promise.resolve({
          items: [{
            id: 'asset-1',
            name: 'BCC产品介绍.pdf',
            originalFilename: 'BCC产品介绍.pdf',
            extension: 'pdf',
            size: '2048',
            status: 'ACTIVE',
            updatedAt: '2026-07-07T00:00:00.000Z',
          }],
          total: 1,
          page: 1,
          pageSize: 8,
        })
      },
    },
  })

  const response = await repository.listFiles({
    keyword: 'BCC',
    page: 1,
    pageSize: 8,
    status: 'ACTIVE',
    isEnabled: true,
  })

  assert.equal(response.success, true)
  assert.equal(calls[0], '/file-assets?page=1&pageSize=8&sortBy=updatedAt&sortOrder=desc&keyword=BCC&status=ACTIVE&isEnabled=true')
  assert.equal(response.data.total, 1)
  assert.equal(response.data.items[0].fileAssetId, 'asset-1')
  assert.equal(response.data.items[0].name, 'BCC产品介绍.pdf')
  assert.equal(response.data.items[0].format, 'pdf')
})

test('lists FileAsset records with safe pagination defaults', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      get(path) {
        calls.push(path)
        return Promise.resolve({ items: [], total: 0 })
      },
    },
  })

  const response = await repository.listFiles({ page: 0, pageSize: -1 })

  assert.equal(response.success, true)
  assert.equal(calls[0], '/file-assets?page=1&pageSize=10&sortBy=updatedAt&sortOrder=desc')
})

test('creates FileAsset metadata through unified apiClient', async () => {
  const originalNow = Date.now
  Date.now = () => 1780000000000
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      post(path, body) {
        calls.push({ path, body })
        return Promise.resolve({
          id: 'asset-2',
          ...body,
          version: 1,
          updatedAt: '2026-07-17T00:00:00.000Z',
        })
      },
    },
  })

  try {
    const response = await repository.createFileAsset({
      name: 'BCC 产品介绍',
      originalFilename: 'BCC产品介绍.pdf',
      extension: '.pdf',
      mimeType: '',
      size: '2048',
      owner: '制造解决方案组',
      description: '只登记元数据',
      status: 'active',
      isEnabled: true,
    })

    assert.equal(response.success, true)
    assert.equal(calls[0].path, '/file-assets')
    assert.deepEqual(calls[0].body, {
      name: 'BCC 产品介绍',
      originalFilename: 'BCC产品介绍.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      size: 2048,
      storageType: 'METADATA_ONLY',
      storageKey: 'metadata-only/1780000000000-bcc.pdf',
      checksum: undefined,
      status: 'ACTIVE',
      owner: '制造解决方案组',
      description: '只登记元数据',
      isEnabled: true,
    })
    assert.equal(response.data.id, 'asset-2')
    assert.equal(response.data.fileAssetId, 'asset-2')
  } finally {
    Date.now = originalNow
  }
})

test('propagates FileAsset create API errors without fake success', async () => {
  const expectedError = new Error('File asset storage key already exists')
  const repository = createFileAssetApiRepository({
    client: {
      post() {
        return Promise.reject(expectedError)
      },
    },
  })

  await assert.rejects(
    () => repository.createFileAsset({
      name: '重复文件',
      originalFilename: 'duplicate.pdf',
      extension: 'pdf',
      mimeType: 'application/pdf',
      owner: '制造解决方案组',
    }),
    (error) => error === expectedError,
  )
})

test('runs upload session API flow through unified apiClient without fake storage keys', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      post(path, body) {
        calls.push({ method: 'POST', path, body })
        if (path === '/file-uploads/initiate') {
          return Promise.resolve({
            uploadSessionId: 'session-1',
            status: 'PENDING',
            uploadMethod: 'multipart',
          })
        }
        return Promise.resolve({
          uploadSessionId: 'session-1',
          status: 'COMPLETED',
          fileAsset: {
            id: 'asset-uploaded',
            name: '上传文件.pdf',
            originalFilename: '上传文件.pdf',
            extension: 'pdf',
            size: 4,
            status: 'ACTIVE',
          },
          fileVersion: {
            id: 'version-uploaded',
            size: '4',
          },
        })
      },
      put(path, body) {
        calls.push({ method: 'PUT', path, body })
        return Promise.resolve({
          uploadSessionId: 'session-1',
          status: 'UPLOADING',
          checksum: 'server-sha256',
        })
      },
    },
  })

  const initiateResponse = await repository.initiateFileUpload({
    originalFilename: '上传文件.pdf',
    mimeType: 'application/pdf',
    size: 4,
    extension: 'pdf',
    displayName: '上传文件',
  })
  const uploadResponse = await repository.uploadFileContent('session-1', new Blob(['test'], { type: 'application/pdf' }))
  const completeResponse = await repository.completeFileUpload('session-1')

  assert.equal(initiateResponse.success, true)
  assert.equal(uploadResponse.success, true)
  assert.equal(completeResponse.success, true)
  assert.equal(calls[0].path, '/file-uploads/initiate')
  assert.equal(calls[0].body.storageKey, undefined)
  assert.equal(calls[0].body.checksum, undefined)
  assert.equal(calls[0].body.uploaderId, undefined)
  assert.equal(Object.hasOwn(calls[0].body, 'targetFileAssetId'), false)
  assert.equal(Object.hasOwn(calls[0].body, 'changeLog'), false)
  assert.equal(calls[1].path, '/file-uploads/session-1/content')
  assert.equal(calls[1].body instanceof FormData, true)
  assert.equal(calls[2].path, '/file-uploads/session-1/complete')
  assert.equal(completeResponse.data.fileAsset.id, 'asset-uploaded')
})

test('downloads and previews FileAsset through apiClient without exposing storageKey', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      download(path) {
        calls.push(path)
        return Promise.resolve({
          blob: new Blob(['file-content'], { type: 'application/pdf' }),
          filename: 'BCC产品介绍.pdf',
          contentType: 'application/pdf',
        })
      },
    },
  })

  const file = {
    fileAssetId: 'asset-1',
    objectKey: 'uploads/should-not-be-sent.pdf',
    storageKey: 'uploads/should-not-be-sent.pdf',
  }
  const downloadResponse = await repository.downloadFileAsset(file)
  const previewResponse = await repository.previewFileAsset(file)

  assert.equal(downloadResponse.success, true)
  assert.equal(previewResponse.success, true)
  assert.deepEqual(calls, [
    '/file-assets/asset-1/download',
    '/file-assets/asset-1/preview',
  ])
  assert.equal(downloadResponse.data.filename, 'BCC产品介绍.pdf')
})

test('initializes upload for existing FileAsset version with targetFileAssetId and changeLog', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      post(path, body) {
        calls.push({ path, body })
        return Promise.resolve({ uploadSessionId: 'session-version', status: 'PENDING' })
      },
    },
  })

  const response = await repository.initiateFileUpload({
    originalFilename: '方案-v2.txt',
    mimeType: 'text/plain',
    size: 12,
    extension: 'txt',
    targetFileAssetId: 'asset-1',
    changeLog: '补充第二版内容',
  })

  assert.equal(response.success, true)
  assert.equal(calls[0].path, '/file-uploads/initiate')
  assert.equal(calls[0].body.targetFileAssetId, 'asset-1')
  assert.equal(calls[0].body.changeLog, '补充第二版内容')
})

test('sends CREATE_NEW only for an explicit duplicate override request', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      post(path, body) {
        calls.push({ path, body })
        return Promise.resolve({ uploadSessionId: 'session-create-new', status: 'PENDING' })
      },
    },
  })

  await repository.initiateFileUpload({
    originalFilename: 'duplicate.pdf',
    mimeType: 'application/pdf',
    size: 4,
    extension: 'pdf',
    duplicateResolution: 'CREATE_NEW',
  })

  assert.equal(calls[0].body.duplicateResolution, 'CREATE_NEW')
  assert.equal(Object.hasOwn(calls[0].body, 'targetFileAssetId'), false)
})

test('uses historical FileVersion preview/download endpoints instead of current version endpoints', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      download(path) {
        calls.push(path)
        return Promise.resolve({ blob: new Blob(['v1']), filename: '方案-v1.txt', contentType: 'text/plain' })
      },
    },
  })

  const file = { fileAssetId: 'asset-1', storageKey: 'must-not-leak' }
  const version = { id: 'version-1', storageKey: 'must-not-leak-version' }

  await repository.previewFileVersion(file, version)
  await repository.downloadFileVersion(file, version)

  assert.deepEqual(calls, [
    '/file-assets/asset-1/versions/version-1/preview',
    '/file-assets/asset-1/versions/version-1/download',
  ])
})

test('sets historical FileVersion as current through file-version update endpoint', async () => {
  const calls = []
  const repository = createFileAssetApiRepository({
    client: {
      patch(path, body) {
        calls.push({ path, body })
        return Promise.resolve({ id: 'version-1', isCurrent: true, version: 2 })
      },
    },
  })

  const response = await repository.setCurrentFileVersion('version-1', 1)

  assert.equal(response.success, true)
  assert.deepEqual(calls[0], {
    path: '/file-versions/version-1/current',
    body: { version: 1 },
  })
})
