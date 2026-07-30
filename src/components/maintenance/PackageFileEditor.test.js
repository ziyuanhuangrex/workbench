import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('PackageFileEditor exposes Stage 38 API-mode file version management actions', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /appConfig\.dataSource === 'api'/)
  assert.match(source, /上传新文件/)
  assert.match(source, /onClick=\{\(\) => onOpenFileUpload\(\)\}/)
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
  assert.match(source, /只建立文件归属/)
  assert.match(source, /检索元数据可在具体文件卡片中单独配置/)
  assert.doesNotMatch(source, /自动加入当前知识包/)
  assert.doesNotMatch(source, /FileAssetCreateModal|新建文件资产|onOpenFileAssetCreate/)
})

test('PackageFileEditor removes the fixed metadata form and opens metadata from a file card', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /配置检索元数据/)
  assert.match(source, /编辑检索元数据/)
  assert.match(source, /PackageFileMetadataModal/)
  assert.doesNotMatch(source, /新增元数据关系/)
  assert.doesNotMatch(source, /fileDraftPanel/)
})

test('PackageFileEditor exposes configured metadata state without changing file ownership', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /已配置检索元数据/)
  assert.match(source, /尚未配置检索元数据，不影响文件归属/)
  assert.match(source, /fileSaveLoading/)
  assert.match(source, /onCloseFileMetadata/)
})

test('PackageFileEditor separates search metadata, current version identity and historical asset title', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /document\.currentFileName/)
  assert.match(source, /document\.currentVersion\?\.originalFilename/)
  assert.match(source, /document\.fileAsset\?\.name/)
  assert.match(source, /检索标题：/)
  assert.match(source, /当前文件：/)
  assert.match(source, /文件资产显示标题（历史）：/)
  assert.match(source, /searchTitle !== currentFileName/)
  assert.match(source, /检索描述：/)
  assert.match(source, /检索标签：/)
})

test('PackageFileEditor keeps file operations bound to the selected FileAsset document', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /onPreviewFile\(document\)/)
  assert.match(source, /onDownloadFile\(document\)/)
  assert.match(source, /onOpenFileUpload\(document\)/)
  assert.match(source, /onToggleFileVersions\(document\)/)
  assert.match(source, /const fileAssetId = document\.fileAssetId/)
})

test('PackageFileEditor keeps Office preview beside download with a FileVersion-scoped loading guard', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /getFilePreviewKey\(document\)/)
  assert.match(source, /getFilePreviewKey\(document, version\)/)
  assert.match(source, /previewPendingKey === getFilePreviewKey/)
  assert.match(source, /预览中\.\.\./)
  assert.match(source, /onDownloadFile\(document\)/)
  assert.match(source, /onDownloadFileVersion\(document, version\)/)
})

test('PackageFileEditor keeps local file registration without broken draft controls', () => {
  const source = readFileSync(new URL('./PackageFileEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /选择本地文件/)
  assert.doesNotMatch(source, /新建文件草稿/)
  assert.doesNotMatch(source, /新增包内文件/)
  assert.match(source, /!isApiMode.*未配置外部链接/)
})
