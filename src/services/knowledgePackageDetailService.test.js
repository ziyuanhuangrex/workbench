import assert from 'node:assert/strict'
import test from 'node:test'
import { createKnowledgePackageDetailService } from './knowledgePackageDetailService.js'

test('uses local service in localStorage mode and does not call API repository', async () => {
  const service = createKnowledgePackageDetailService({
    config: { dataSource: 'localStorage' },
    apiRepository: {
      getKnowledgePackageDetail() {
        throw new Error('API repository should not be called')
      },
    },
    localService: {
      getKnowledgePackageById(id) {
        assert.equal(id, 'local-pack')
        return {
          id,
          name: '本地知识包',
          files: [],
        }
      },
    },
  })

  const result = await service.getKnowledgePackageDetail('local-pack')

  assert.equal(result.id, 'local-pack')
  assert.equal(result.name, '本地知识包')
  assert.deepEqual(result.files, [])
})

test('uses API repository in api mode and maps backend detail', async () => {
  const service = createKnowledgePackageDetailService({
    config: { dataSource: 'api' },
    apiRepository: {
      async getKnowledgePackageDetail(id) {
        assert.equal(id, 'api-pack')
        return {
          id,
          name: 'API 知识包',
          businessScene: { id: 'scene-1', code: 'rd', name: '研发域' },
          files: [
            {
              packageFileId: 'pf-1',
              displayName: 'API 文件',
              fileAsset: { id: 'fa-1', name: 'API 文件', extension: 'pdf', size: 100 },
              currentVersion: null,
            },
          ],
        }
      },
    },
    localService: {
      getKnowledgePackageById() {
        throw new Error('local service should not be called')
      },
    },
  })

  const result = await service.getKnowledgePackageDetail('api-pack')

  assert.equal(result.name, 'API 知识包')
  assert.equal(result.sceneName, '研发域')
  assert.equal(result.files[0].fileAsset.size, '100')
  assert.equal(result.files[0].currentVersion, null)
})

test('maps API detail material type to maintenance workflow task id', async () => {
  const service = createKnowledgePackageDetailService({
    config: { dataSource: 'api' },
    apiRepository: {
      async getKnowledgePackageDetail() {
        return {
          id: 'api-pack',
          name: 'API 知识包',
          businessStage: { id: 'stage-1', code: 'solution', name: '方案设计' },
          materialType: { id: 'material-1', code: 'ppt', name: '方案PPT' },
          files: [],
        }
      },
    },
  })

  const result = await service.getKnowledgePackageDetail('api-pack')

  assert.equal(result.workflowStageId, 'stage-1')
  assert.equal(result.workflowTaskId, 'stage-1:material-1')
})

test('rejects missing id and local missing package safely', async () => {
  const service = createKnowledgePackageDetailService({
    config: { dataSource: 'localStorage' },
    localService: {
      getKnowledgePackageById() {
        return null
      },
    },
  })

  await assert.rejects(
    () => service.getKnowledgePackageDetail(''),
    {
      name: 'ApiRequestError',
      code: 'INVALID_KNOWLEDGE_PACKAGE_ID',
    },
  )
  await assert.rejects(
    () => service.getKnowledgePackageDetail('missing-pack'),
    {
      name: 'ApiRequestError',
      status: 404,
      code: 'NOT_FOUND',
    },
  )
})
