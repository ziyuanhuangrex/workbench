import assert from 'node:assert/strict'
import test from 'node:test'
import { mapSearchResponse } from '../mappers/searchResultMapper.js'
import { createSearchService, normalizeSearchQuery } from './searchService.js'

test('normalizes frontend filters to backend Search API query', () => {
  const query = normalizeSearchQuery(
    {
      sceneId: 'scene-id',
      workflowStageId: 'stage-id',
      productId: 'product-id',
      workflowTaskId: 'material-id',
      query: '  无人机  ',
    },
    {
      page: 3,
      pageSize: 10,
    },
  )

  assert.deepEqual(query, {
    page: 3,
    pageSize: 10,
    keyword: '无人机',
    businessSceneId: 'scene-id',
    businessStageId: 'stage-id',
    productId: 'product-id',
    materialTypeId: 'material-id',
    packageStatus: undefined,
    packageIsEnabled: undefined,
    fileStatus: undefined,
    fileIsEnabled: undefined,
    hasFiles: undefined,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  })
})

test('normalizes API workflow task composite IDs to the material type UUID', () => {
  const query = normalizeSearchQuery({ workflowTaskId: 'stage-uuid:material-type-uuid' })

  assert.equal(query.materialTypeId, 'material-type-uuid')
})

test('uses local service in localStorage mode and paginates results', async () => {
  const service = createSearchService({
    config: { dataSource: 'localStorage' },
    localService: {
      getKnowledgePackages() {
        return [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
      },
    },
    apiRepository: {
      searchKnowledgePackages() {
        throw new Error('API repository should not be called')
      },
    },
  })

  const result = await service.searchKnowledgePackages({}, { page: 2, pageSize: 2 })

  assert.deepEqual(result.items, [{ id: 'c' }])
  assert.deepEqual(result.pagination, {
    page: 2,
    pageSize: 2,
    total: 3,
    totalPages: 2,
  })
})

test('uses only the real Search API repository in api mode and maps backend result', async () => {
  const service = createSearchService({
    config: { dataSource: 'api' },
    localService: {
      getKnowledgePackages() {
        throw new Error('local service should not be called')
      },
    },
    apiRepository: {
      async searchKnowledgePackages(query) {
        assert.equal(query.keyword, 'GPU')
        return createBackendResponse()
      },
    },
  })

  const result = await service.searchKnowledgePackages({ query: ' GPU ' }, { page: 1, pageSize: 20 })

  assert.equal(result.items.length, 1)
  assert.equal(result.items[0].name, 'GPU 售前知识包')
  assert.equal(result.items[0].sceneName, '研发域')
  assert.equal(result.items[0].files[0].currentVersion.size, '9007199254740993')
  assert.equal(result.items[0].files[0].currentVersion.storageKey, undefined)
  assert.deepEqual(result.items[0].matchedFiles, [
    {
      packageFileId: 'pf-1',
      displayName: 'GPU 方案 PPT',
      searchTitle: 'GPU 检索标题',
      currentFileName: 'gpu-real-file.pptx',
      currentFileExtension: 'pptx',
      currentFileMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      assetDisplayTitle: 'GPU 方案 PPT',
      actualFileName: 'gpu-real-file.pptx',
      matchFields: ['检索标签'],
    },
  ])
  assert.equal(result.pagination.total, 1)
})

test('maps currentVersion null safely and keeps empty pagination stable', () => {
  const result = mapSearchResponse({
    items: [
      {
        id: 'pack-1',
        name: '无版本知识包',
        businessScene: { id: 'scene-1', code: 'rd', name: '研发域' },
        businessStage: { id: 'stage-1', code: 'prepare', name: '前期准备' },
        product: { id: 'product-1', code: 'gpu', name: 'GPU', category: '基础云' },
        materialType: { id: 'material-1', code: 'doc', name: '产品资料' },
        files: [
          {
            packageFileId: 'pf-1',
            displayName: '登记文件',
            fileAsset: { id: 'fa-1', name: '登记文件', extension: 'pdf', status: 'ACTIVE', isEnabled: true },
            currentVersion: null,
          },
        ],
      },
    ],
    pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
  })

  assert.equal(result.items[0].files[0].currentVersion, null)
  assert.equal(result.items[0].files[0].storageStatus, 'metadata-only')
  assert.equal(result.pagination.totalPages, 0)
})

function createBackendResponse() {
  return {
    items: [
      {
        id: 'pack-1',
        code: 'gpu-package',
        name: 'GPU 售前知识包',
        description: 'GPU 方案资料',
        owner: '解决方案组',
        status: 'ACTIVE',
        sortOrder: 0,
        isEnabled: true,
        createdAt: '2026-07-15T00:00:00.000Z',
        updatedAt: '2026-07-15T00:00:00.000Z',
        version: 1,
        businessScene: { id: 'scene-1', code: 'rd', name: '研发域' },
        businessStage: { id: 'stage-1', code: 'solution', name: '方案设计' },
        product: { id: 'product-1', code: 'gpu', name: 'GPU', category: '基础云' },
        materialType: { id: 'material-1', code: 'ppt', name: '方案PPT' },
        matchedFiles: [{
          packageFileId: 'pf-1',
          displayName: 'GPU 方案 PPT',
          searchTitle: 'GPU 检索标题',
          currentFileName: 'gpu-real-file.pptx',
          currentFileExtension: 'pptx',
          currentFileMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          assetDisplayTitle: 'GPU 方案 PPT',
          actualFileName: 'gpu-real-file.pptx',
          matchFields: ['检索标签'],
        }],
        files: [
          {
            packageFileId: 'pf-1',
            displayName: 'GPU 方案 PPT',
            sortOrder: 1,
            isRequired: true,
            note: '售前材料',
            fileAsset: {
              id: 'fa-1',
              name: 'GPU 方案 PPT',
              originalFilename: 'gpu.pptx',
              extension: 'pptx',
              mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              status: 'ACTIVE',
              isEnabled: true,
              storageKey: 'should-not-leak',
            },
            currentVersion: {
              id: 'fv-1',
              versionNumber: 1,
              originalFilename: 'gpu.pptx',
              extension: 'pptx',
              mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              size: '9007199254740993',
              checksum: null,
              createdAt: '2026-07-15T00:00:00.000Z',
              storageKey: 'should-not-leak',
            },
          },
        ],
        fileCount: 1,
      },
    ],
    pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  }
}
