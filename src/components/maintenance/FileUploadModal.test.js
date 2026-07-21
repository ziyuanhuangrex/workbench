import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('FileUploadModal distinguishes real upload from PackageFile relation creation', () => {
  const source = readFileSync(new URL('./FileUploadModal.jsx', import.meta.url), 'utf8')

  assert.match(source, /上传新文件/)
  assert.match(source, /type="file"/)
  assert.match(source, /确认后再添加到当前知识包/)
  assert.match(source, /上传新版本/)
  assert.match(source, /版本变更说明/)
  assert.match(source, /initializing/)
  assert.match(source, /uploading/)
  assert.match(source, /completing/)
  assert.match(source, /disabled=\{busy\}/)
})

test('FileUploadModal documents new version and initial version effects truthfully', () => {
  const source = readFileSync(new URL('./FileUploadModal.jsx', import.meta.url), 'utf8')

  assert.match(source, /创建 FileAsset 和初始 FileVersion/)
  assert.match(source, /选择器中确认后再添加到当前知识包/)
  assert.match(source, /生成新的 FileVersion/)
  assert.match(source, /自动设为该文件资产的当前版本/)
})
