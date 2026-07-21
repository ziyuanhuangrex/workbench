import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('PackageFileEditor exposes Stage 38 API-mode file version management actions', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /appConfig\.dataSource === 'api'/)
  assert.match(source, /上传新文件/)
  assert.match(source, /上传新版本/)
  assert.match(source, /上传首个真实版本/)
  assert.match(source, /收起版本/)
  assert.match(source, /设为当前/)
  assert.match(source, /onPreviewFileVersion/)
  assert.match(source, /onDownloadFileVersion/)
})

test('PackageFileEditor describes API-mode new upload as explicit PackageFile binding', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /上传新文件/)
  assert.match(source, /添加已有文件/)
  assert.match(source, /只维护 FileAsset 与知识包关系/)
  assert.doesNotMatch(source, /自动加入当前知识包/)
})

test('PackageFileEditor warns localStorage mode is metadata-only and not real upload', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /localStorage 模式/)
  assert.match(source, /不会上传到服务器/)
  assert.match(source, /不会生成真实 FileVersion/)
  assert.match(source, /仅提取本地文件名、大小、格式等元数据/)
})