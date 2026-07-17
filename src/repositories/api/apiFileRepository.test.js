import assert from 'node:assert/strict'
import test from 'node:test'
import { createFileAssetApiRepository } from './apiFileRepository.js'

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
  assert.equal(calls[1].path, '/file-uploads/session-1/content')
  assert.equal(calls[1].body instanceof FormData, true)
  assert.equal(calls[2].path, '/file-uploads/session-1/complete')
  assert.equal(completeResponse.data.fileAsset.id, 'asset-uploaded')
})
