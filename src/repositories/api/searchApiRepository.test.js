import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildSearchQueryString,
  createSearchApiRepository,
} from './searchApiRepository.js'

test('builds Search API query parameters without empty values', () => {
  const queryString = buildSearchQueryString({
    page: 2,
    pageSize: 20,
    keyword: '  千帆  ',
    businessSceneId: 'scene-id',
    businessStageId: 'stage-id',
    productId: 'product-id',
    materialTypeId: 'material-id',
    sortBy: 'updatedAt',
    sortOrder: 'desc',
    fileStatus: '',
    hasFiles: undefined,
  })
  const params = new URLSearchParams(queryString)

  assert.equal(params.get('page'), '2')
  assert.equal(params.get('pageSize'), '20')
  assert.equal(params.get('keyword'), '千帆')
  assert.equal(params.get('businessSceneId'), 'scene-id')
  assert.equal(params.get('businessStageId'), 'stage-id')
  assert.equal(params.get('productId'), 'product-id')
  assert.equal(params.get('materialTypeId'), 'material-id')
  assert.equal(params.get('sortBy'), 'updatedAt')
  assert.equal(params.get('sortOrder'), 'desc')
  assert.equal(params.has('fileStatus'), false)
  assert.equal(params.has('hasFiles'), false)
})

test('calls unified apiClient get with Search API path', async () => {
  const calls = []
  const repository = createSearchApiRepository({
    get(path) {
      calls.push(path)
      return Promise.resolve({ items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 } })
    },
  })

  await repository.searchKnowledgePackages({
    page: 1,
    pageSize: 20,
    keyword: 'GPU',
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0], '/search/knowledge-packages?page=1&pageSize=20&keyword=GPU')
})
