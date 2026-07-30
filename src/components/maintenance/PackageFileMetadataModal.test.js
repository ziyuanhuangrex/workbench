import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./PackageFileMetadataModal.jsx', import.meta.url), 'utf8')

test('metadata modal uses the real Stage 60 interaction labels and target context', () => {
  assert.match(source, /配置检索元数据/)
  assert.match(source, /编辑检索元数据/)
  assert.match(source, /所属知识包/)
  assert.match(source, /当前文件/)
  assert.match(source, /保存元数据/)
  assert.match(source, /保存修改/)
  assert.match(source, /保存中…/)
  assert.match(source, />取消</)
  assert.doesNotMatch(source, /FileAsset ID/)
})

test('metadata modal separates editable search metadata from immutable file identity', () => {
  assert.match(source, /检索标题/)
  assert.match(source, /检索描述/)
  assert.match(source, /检索标签/)
  assert.match(source, /file\.currentFileName/)
  assert.match(source, /file\.currentVersion\?\.originalFilename/)
  assert.doesNotMatch(source, /file\.fileAsset\?\.name \|\|/)
  assert.match(source, /当前检索标题/)
  assert.match(source, /searchTitle !== fileName/)
  assert.match(source, /文件来源/)
  assert.match(source, /fileSource \|\| '未标明'/)
  assert.match(source, /原始文件名、格式、存储位置、SHA-256 和版本/)
  assert.match(source, /readOnly/)
  assert.match(source, /取消不会提交任何修改/)
})
