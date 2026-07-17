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
        return Promise.resolve({ id: 'pack-1' })
      },
    },
  })

  const result = await repository.getKnowledgePackageDetail('pack-1')

  assert.deepEqual(result, { id: 'pack-1' })
  assert.equal(calls.length, 1)
  assert.equal(calls[0], '/knowledge-packages/pack-1')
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

test('rejects missing package id before sending request', async () => {
  const repository = createKnowledgePackageApiRepository({
    client: {
      get() {
        throw new Error('apiClient should not be called')
      },
    },
  })

  assert.throws(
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
