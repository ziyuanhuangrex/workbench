import assert from 'node:assert/strict'
import test from 'node:test'
import { getFilePreviewKey, isPreviewSupported } from './documentViewUtils.js'

test('Office Open XML, PDF and images are previewable while unsupported formats remain download-only', () => {
  assert.equal(isPreviewSupported({ extension: 'docx' }), true)
  assert.equal(isPreviewSupported({ mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), true)
  assert.equal(isPreviewSupported({ extension: 'pptx' }), true)
  assert.equal(isPreviewSupported({ extension: 'pdf' }), true)
  assert.equal(isPreviewSupported({ mimeType: 'image/png' }), true)
  assert.equal(isPreviewSupported({ extension: 'doc' }), false)
  assert.equal(isPreviewSupported({ extension: 'zip' }), false)
})

test('preview pending identity follows the exact current or historical FileVersion', () => {
  const file = { fileAssetId: 'asset-1', currentVersion: { id: 'version-2' } }
  assert.equal(getFilePreviewKey(file), 'version-2')
  assert.equal(getFilePreviewKey(file, { id: 'version-1' }), 'version-1')
  assert.equal(getFilePreviewKey({ fileAssetId: 'asset-2' }), 'asset-2')
})
