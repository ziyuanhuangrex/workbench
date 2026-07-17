import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('FileUploadModal distinguishes real upload from PackageFile relation creation', () => {
  const source = readFileSync(new URL('./FileUploadModal.jsx', import.meta.url), 'utf8')

  assert.match(source, /上传新文件/)
  assert.match(source, /type="file"/)
  assert.match(source, /不会自动加入当前知识包/)
  assert.match(source, /initializing/)
  assert.match(source, /uploading/)
  assert.match(source, /completing/)
  assert.match(source, /disabled=\{busy\}/)
})
