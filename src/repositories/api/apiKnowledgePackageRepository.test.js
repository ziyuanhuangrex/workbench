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
