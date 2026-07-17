import assert from 'node:assert/strict'
import test from 'node:test'
import { localFileRepository } from './localFileRepository.js'

test('localStorage repository does not fake real upload success', () => {
  const initiate = localFileRepository.initiateFileUpload({ originalFilename: 'demo.pdf' })
  const upload = localFileRepository.uploadFileContent('session-1', new Blob(['demo']))
  const complete = localFileRepository.completeFileUpload('session-1')

  assert.equal(initiate.success, false)
  assert.equal(upload.success, false)
  assert.equal(complete.success, false)
  assert.match(initiate.error, /不支持真实文件上传/)
})
