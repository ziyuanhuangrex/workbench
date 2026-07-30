import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('workbench Office preview prevents duplicate requests and keeps a download fallback message', async () => {
  const source = await readFile(new URL('./main.jsx', import.meta.url), 'utf8')

  assert.equal(source.includes('previewPendingRef.current.has(previewKey)'), true)
  assert.equal(source.includes('setPreviewPendingIds'), true)
  assert.equal(source.includes('该文件暂时无法在线预览，请下载后查看。'), true)
  assert.equal(source.includes('fileService.downloadFileAsset(documentItem)'), true)
})
