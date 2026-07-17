import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiRequestError } from '../api/apiErrors.js'
import { createKnowledgePackageServiceForTest } from './knowledgePackageService.js'

test('createKnowledgePackage keeps localStorage mode compatible', async () => {
  const calls = []
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'localStorage' },
    repository: {
      getAll() {
        return []
      },
      create(payload) {
        calls.push(payload)
        return { success: true, data: { id: 'local-pack', ...payload } }
      },
    },
  })

  const response = await service.createKnowledgePackage({
    code: 'local-pack',
    name: '本地知识包',
    productId: 'product-id',
    status: 'active',
  })

  assert.equal(response.success, true)
  assert.equal(calls[0].code, 'local-pack')
  assert.equal(calls[0].status, 'active')
})

test('createKnowledgePackage skips local duplicate check in api mode and delegates to API repository', async () => {
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      getAll() {
        throw new Error('getAll should not be called in API create path')
      },
      create(payload) {
        return Promise.resolve({ success: true, data: { id: 'api-pack', ...payload } })
      },
    },
  })

  const response = await service.createKnowledgePackage({
    code: 'api-pack',
    name: 'API 知识包',
    productId: 'product-id',
    status: 'active',
  })

  assert.equal(response.success, true)
  assert.equal(response.data.id, 'api-pack')
})

test('createKnowledgePackage validates code, name and product before repository call', async () => {
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      getAll() {
        return []
      },
      create() {
        throw new Error('repository should not be called')
      },
    },
  })

  assert.deepEqual(await service.createKnowledgePackage({ name: '无 Code', productId: 'p' }), {
    success: false,
    error: '知识包 Code 不能为空',
    code: 'INVALID_PACKAGE_CODE',
    data: null,
  })
  assert.deepEqual(await service.createKnowledgePackage({ code: 'missing-name', productId: 'p' }), {
    success: false,
    error: '知识包名称不能为空',
    code: 'INVALID_PACKAGE',
    data: null,
  })
  assert.deepEqual(await service.createKnowledgePackage({ code: 'missing-product', name: '无产品' }), {
    success: false,
    error: '请先选择产品，或新增产品后再保存知识包。',
    code: 'INVALID_PACKAGE',
    data: null,
  })
})

test('updateKnowledgePackage keeps localStorage mode compatible', async () => {
  const calls = []
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'localStorage' },
    repository: {
      getAll() {
        return []
      },
      update(id, payload) {
        calls.push({ id, payload })
        return { success: true, data: { id, ...payload } }
      },
    },
  })

  const response = service.updateKnowledgePackage('local-pack', {
    code: 'attempted-code-change',
    name: '本地知识包编辑',
    productId: 'product-id',
    status: 'active',
    version: 2,
    documents: [{ id: 'file-1' }],
    files: [{ id: 'file-1' }],
  })

  assert.equal(response.success, true)
  assert.equal(calls[0].id, 'local-pack')
  assert.equal('code' in calls[0].payload, false)
  assert.equal('documents' in calls[0].payload, false)
  assert.equal('files' in calls[0].payload, false)
  assert.equal(calls[0].payload.version, 2)
})

test('updateKnowledgePackage skips local duplicate check in api mode and delegates to API repository', async () => {
  const calls = []
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      getAll() {
        throw new Error('getAll should not be called in API update path')
      },
      update(id, payload) {
        calls.push({ id, payload })
        return Promise.resolve({ success: true, data: { id, ...payload, version: payload.version + 1 } })
      },
    },
  })

  const response = await service.updateKnowledgePackage('api-pack', {
    code: 'attempted-code-change',
    name: 'API 知识包编辑',
    productId: 'product-id',
    status: 'active',
    version: 4,
  })

  assert.equal(response.success, true)
  assert.equal(response.data.id, 'api-pack')
  assert.equal(response.data.version, 5)
  assert.equal(calls[0].id, 'api-pack')
  assert.equal('code' in calls[0].payload, false)
})

test('updateKnowledgePackage maps API version conflict to form-friendly failure', async () => {
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      getAll() {
        return []
      },
      update() {
        return Promise.reject(new ApiRequestError('Knowledge package version conflict', {
          status: 409,
          code: 'VERSION_CONFLICT',
        }))
      },
    },
  })

  const response = await service.updateKnowledgePackage('api-pack', {
    code: 'api-pack',
    name: 'API 知识包编辑',
    productId: 'product-id',
    status: 'active',
    version: 1,
  })

  assert.deepEqual(response, {
    success: false,
    error: 'Knowledge package version conflict',
    code: 'VERSION_CONFLICT',
    data: null,
  })
})

test('deleteKnowledgePackage keeps localStorage mode compatible and passes version', async () => {
  const calls = []
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'localStorage' },
    repository: {
      delete(id, payload) {
        calls.push({ id, payload })
        return { success: true, data: { id } }
      },
    },
  })

  const response = service.deleteKnowledgePackage('local-pack', { version: 2 })

  assert.equal(response.success, true)
  assert.deepEqual(calls[0], {
    id: 'local-pack',
    payload: { version: 2 },
  })
})

test('deleteKnowledgePackage maps API version conflict to form-friendly failure', async () => {
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      delete() {
        return Promise.reject(new ApiRequestError('Knowledge package version conflict', {
          status: 409,
          code: 'VERSION_CONFLICT',
        }))
      },
    },
  })

  const response = await service.deleteKnowledgePackage('api-pack', { version: 1 })

  assert.deepEqual(response, {
    success: false,
    error: 'Knowledge package version conflict',
    code: 'VERSION_CONFLICT',
    data: null,
  })
})

test('package file operations delegate to repository with versions', async () => {
  const calls = []
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      addFiles(packId, files) {
        calls.push({ action: 'addFiles', packId, files })
        return Promise.resolve({ success: true, data: { id: packId, documents: files } })
      },
      updateFile(packId, fileId, updates) {
        calls.push({ action: 'updateFile', packId, fileId, updates })
        return Promise.resolve({ success: true, data: { id: packId } })
      },
      removeFileFromKnowledgePackage(packId, fileId, payload) {
        calls.push({ action: 'removeFile', packId, fileId, payload })
        return Promise.resolve({ success: true, data: { id: packId } })
      },
      reorderPackageFiles(packId, files) {
        calls.push({ action: 'reorder', packId, files })
        return Promise.resolve({ success: true, data: { id: packId } })
      },
    },
  })

  await service.addFilesToKnowledgePackage('pack-1', [{ fileAssetId: 'asset-1' }])
  await service.updateKnowledgeFile('pack-1', 'pf-1', { version: 2 })
  await service.removeFileFromKnowledgePackage('pack-1', 'pf-1', { version: 3 })
  await service.reorderPackageFiles('pack-1', [{ id: 'pf-1', version: 4 }])

  assert.deepEqual(calls, [
    { action: 'addFiles', packId: 'pack-1', files: [{ fileAssetId: 'asset-1' }] },
    { action: 'updateFile', packId: 'pack-1', fileId: 'pf-1', updates: { version: 2 } },
    { action: 'removeFile', packId: 'pack-1', fileId: 'pf-1', payload: { version: 3 } },
    { action: 'reorder', packId: 'pack-1', files: [{ id: 'pf-1', version: 4 }] },
  ])
})

test('package file API errors map to form-friendly failures', async () => {
  const service = createKnowledgePackageServiceForTest({
    config: { dataSource: 'api' },
    repository: {
      removeFileFromKnowledgePackage() {
        return Promise.reject(new ApiRequestError('Package file version conflict', {
          status: 409,
          code: 'VERSION_CONFLICT',
        }))
      },
    },
  })

  const response = await service.removeFileFromKnowledgePackage('pack-1', 'pf-1', { version: 1 })

  assert.deepEqual(response, {
    success: false,
    error: 'Package file version conflict',
    code: 'VERSION_CONFLICT',
    data: null,
  })
})
