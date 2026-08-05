import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiRequestError } from '../../api/apiErrors.js'
import { createKnowledgePackageApiRepository } from './apiKnowledgePackageRepository.js'

test('calls unified apiClient get with KnowledgePackage detail path', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      get(path) {
        calls.push(path)
        if (path.startsWith('/package-files')) {
          return Promise.resolve({ items: [{ id: 'pf-1', fileAssetId: 'asset-1', version: 3, sortOrder: 0 }] })
        }
        return Promise.resolve({ id: 'pack-1', files: [{ packageFileId: 'pf-1', displayName: '文件' }] })
      },
    },
  })

  const result = await repository.getKnowledgePackageDetail('pack-1')

  assert.equal(result.id, 'pack-1')
  assert.equal(result.files[0].version, 3)
  assert.equal(result.files[0].fileAssetId, 'asset-1')
  assert.equal(calls.length, 2)
  assert.equal(calls[0], '/knowledge-packages/pack-1')
  assert.equal(calls[1], '/package-files?knowledgePackageId=pack-1&page=1&pageSize=100&sortBy=sortOrder&sortOrder=asc')
})

test('encodes package id and propagates API errors', async () => {
  const expectedError = new ApiRequestError('not found', { status: 404, code: 'NOT_FOUND' })
  const repository = createKnowledgePackageApiRepository({
    client: {
      get(path) {
        assert.equal(path, '/knowledge-packages/pack%20id')
        return Promise.reject(expectedError)
      },
    },
  })

  await assert.rejects(
    () => repository.getKnowledgePackageDetail('pack id'),
    (error) => error === expectedError,
  )
})

test('creates PackageFile relation and refreshes KnowledgePackage detail', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      post(path, body) {
        calls.push({ method: 'post', path, body })
        return Promise.resolve({ id: 'pf-1', ...body, version: 1 })
      },
      get(path) {
        calls.push({ method: 'get', path })
        if (path.startsWith('/package-files')) {
          return Promise.resolve({ items: [{ id: 'pf-1', fileAssetId: 'asset-1', version: 1, sortOrder: 0 }] })
        }
        return Promise.resolve({
          id: 'pack-1',
          name: '知识包',
          files: [{ packageFileId: 'pf-1', displayName: '方案PPT', fileAsset: { id: 'asset-1', name: '方案PPT' } }],
        })
      },
    },
  })

  const response = await repository.addFiles('pack-1', [{
    fileAssetId: 'asset-1',
    title: '方案PPT',
    description: '售前材料',
    owner: '解决方案组',
  }])

  assert.deepEqual(calls[0], {
    method: 'post',
    path: '/package-files',
    body: {
      knowledgePackageId: 'pack-1',
      fileAssetId: 'asset-1',
      displayName: undefined,
      sortOrder: 0,
      isRequired: false,
      note: undefined,
      tags: [],
      createdBy: '解决方案组',
    },
  })
  assert.equal(response.success, true)
  assert.equal(response.data.documents[0].version, 1)
})

test('updates and removes PackageFile relation with optimistic version', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      put(path, body) {
        calls.push({ method: 'put', path, body })
        return Promise.resolve({ id: 'pf-1', ...body, version: body.version + 1 })
      },
      delete(path) {
        calls.push({ method: 'delete', path })
        return Promise.resolve(null)
      },
      get(path) {
        calls.push({ method: 'get', path })
        return Promise.resolve(path.startsWith('/package-files') ? { items: [] } : { id: 'pack-1', files: [] })
      },
    },
  })

  await repository.updateFile('pack-1', 'pf-1', {
    title: '更新展示名',
    description: '更新备注',
    version: 2,
  })
  await repository.removeFileFromKnowledgePackage('pack-1', 'pf-1', { version: 3 })

  assert.deepEqual(calls[0], {
    method: 'put',
    path: '/package-files/pf-1',
    body: {
      displayName: '更新展示名',
      sortOrder: undefined,
      isRequired: undefined,
      note: '更新备注',
      tags: undefined,
      version: 2,
    },
  })
  assert.equal(calls.some((call) => call.method === 'delete' && call.path === '/package-files/pf-1?version=3'), true)
})

test('reorders PackageFile relations with relation versions', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      patch(path, body) {
        calls.push({ path, body })
        return Promise.resolve({ id: path, version: body.version + 1 })
      },
      get(path) {
        return Promise.resolve(path.startsWith('/package-files') ? { items: [] } : { id: 'pack-1', files: [] })
      },
    },
  })

  await repository.reorderPackageFiles('pack-1', [
    { id: 'pf-a', version: 4 },
    { id: 'pf-b', version: 8 },
  ])

  assert.deepEqual(calls, [
    { path: '/package-files/pf-a/sort-order', body: { sortOrder: 0, version: 4 } },
    { path: '/package-files/pf-b/sort-order', body: { sortOrder: 1, version: 8 } },
  ])
})

test('rejects missing package id before sending request', async () => {
  const repository = createKnowledgePackageApiRepository({
    client: {
      get() {
        throw new Error('apiClient should not be called')
      },
    },
  })

  await assert.rejects(
    () => repository.getKnowledgePackageDetail('  '),
    {
      name: 'ApiRequestError',
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    },
  )
})

test('posts KnowledgePackage create payload through unified apiClient', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      post(path, body) {
        calls.push({ path, body })
        return Promise.resolve({
          id: 'pack-1',
          code: 'original-code',
          name: body.name,
          businessSceneId: body.businessSceneId,
          businessStageId: body.businessStageId,
          productId: body.productId,
          materialTypeId: body.materialTypeId,
          status: body.status,
        })
      },
    },
  })

  const response = await repository.create({
    code: 'new-package',
    name: '新增知识包',
    description: '说明',
    owner: '解决方案组',
    sceneId: 'scene-id',
    workflowStageId: 'stage-id',
    workflowTaskId: 'stage-id:material-id',
    productId: 'product-id',
    status: 'active',
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].path, '/knowledge-packages')
  assert.deepEqual(calls[0].body, {
    code: 'new-package',
    name: '新增知识包',
    description: '说明',
    owner: '解决方案组',
    businessSceneId: 'scene-id',
    businessStageId: 'stage-id',
    productId: 'product-id',
    materialTypeId: 'material-id',
    status: 'ACTIVE',
    isEnabled: true,
  })
  assert.equal(response.success, true)
  assert.equal(response.data.sceneId, 'scene-id')
  assert.equal(response.data.workflowStageId, 'stage-id')
  assert.equal(response.data.workflowTaskId, 'stage-id:material-id')
  assert.equal(response.data.status, 'active')
})

test('rejects KnowledgePackage create without code', async () => {
  const repository = createKnowledgePackageApiRepository({
    client: {
      post() {
        throw new Error('apiClient should not be called')
      },
    },
  })

  await assert.rejects(
    () => repository.create({ name: '缺少 Code' }),
    {
      name: 'ApiRequestError',
      code: 'INVALID_KNOWLEDGE_PACKAGE_CODE',
    },
  )
})

test('creates a knowledge package with explicitly cleared workflow metadata', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      post(path, body) {
        calls.push({ path, body })
        return Promise.resolve({ id: 'pack-optional', ...body })
      },
    },
  })

  await repository.create({
    code: 'optional-workflow',
    name: '仅一级入口知识包',
    owner: '解决方案组',
    sceneId: 'scene-id',
    productId: 'product-id',
    workflowStageId: null,
    workflowTaskId: null,
  })

  assert.deepEqual(calls[0].body.businessStageId, null)
  assert.deepEqual(calls[0].body.materialTypeId, null)
})

test('puts KnowledgePackage update payload with version through unified apiClient', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      put(path, body) {
        calls.push({ path, body })
        return Promise.resolve({
          id: 'pack-1',
          code: 'original-code',
          name: body.name,
          businessSceneId: body.businessSceneId,
          businessStageId: body.businessStageId,
          productId: body.productId,
          materialTypeId: body.materialTypeId,
          status: body.status,
          version: body.version + 1,
        })
      },
    },
  })

  const response = await repository.update('pack 1', {
    code: 'updated-package',
    name: '已编辑知识包',
    description: '更新说明',
    owner: '解决方案组',
    sceneId: 'scene-id',
    workflowStageId: 'stage-id',
    workflowTaskId: 'stage-id:material-id',
    productId: 'product-id',
    status: 'archived',
    isEnabled: true,
    sortOrder: 12,
    version: 3,
    documents: [{ id: 'file-1' }],
    files: [{ id: 'file-1' }],
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].path, '/knowledge-packages/pack%201')
  assert.deepEqual(calls[0].body, {
    name: '已编辑知识包',
    description: '更新说明',
    owner: '解决方案组',
    businessSceneId: 'scene-id',
    businessStageId: 'stage-id',
    productId: 'product-id',
    materialTypeId: 'material-id',
    status: 'ARCHIVED',
    isEnabled: true,
    sortOrder: 12,
    version: 3,
  })
  assert.equal(response.success, true)
  assert.equal(response.data.code, 'original-code')
  assert.equal(response.data.version, 4)
  assert.equal(response.data.workflowTaskId, 'stage-id:material-id')
})

test('rejects KnowledgePackage update without version', async () => {
  const repository = createKnowledgePackageApiRepository({
    client: {
      put() {
        throw new Error('apiClient should not be called')
      },
    },
  })

  await assert.rejects(
    () => repository.update('pack-1', { name: '缺少版本' }),
    {
      name: 'ApiRequestError',
      code: 'INVALID_KNOWLEDGE_PACKAGE_VERSION',
    },
  )
})

test('deletes KnowledgePackage through unified apiClient with version query', async () => {
  const calls = []
  const repository = createKnowledgePackageApiRepository({
    client: {
      delete(path) {
        calls.push(path)
        return Promise.resolve(null)
      },
    },
  })

  const response = await repository.delete('pack 1', { version: 7 })

  assert.equal(calls.length, 1)
  assert.equal(calls[0], '/knowledge-packages/pack%201?version=7')
  assert.deepEqual(response, {
    success: true,
    data: {
      id: 'pack 1',
      version: 7,
    },
  })
})

test('rejects KnowledgePackage delete without version', async () => {
  const repository = createKnowledgePackageApiRepository({
    client: {
      delete() {
        throw new Error('apiClient should not be called')
      },
    },
  })

  await assert.rejects(
    () => repository.delete('pack-1', {}),
    {
      name: 'ApiRequestError',
      code: 'INVALID_KNOWLEDGE_PACKAGE_VERSION',
    },
  )
})

test('resets only fixed demo knowledge packages through the real backend endpoint', async () => {
  let call
  const repository = createKnowledgePackageApiRepository({ client: { post(path, body) { call = { path, body }; return Promise.resolve({ restoredCount: 2, createdCount: 0, existingCount: 4 }) } } })
  const result = await repository.reset()
  assert.equal(call.path, '/demo-data/knowledge-packages/reset')
  assert.equal(call.body, undefined)
  assert.equal(result.restoredCount, 2)
})
