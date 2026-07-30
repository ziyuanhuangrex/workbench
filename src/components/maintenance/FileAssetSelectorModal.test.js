import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./FileAssetSelectorModal.jsx', import.meta.url), 'utf8')

test('FileAssetSelectorModal copy makes PackageFile binding explicit after upload', () => {
  assert.match(source, /已有文件资产/)
  assert.match(source, /添加已有文件/)
  assert.match(source, /暂不加入/)
  assert.match(source, /只有点击“添加到知识包”才会创建 PackageFile 关系/)
  assert.match(source, /文件已上传，等待加入知识包/)
  assert.match(source, /如需加入当前知识包，请确认选择后点击“添加到知识包”/)
  assert.doesNotMatch(source, /新建文件资产/)
})

test('FileAssetSelectorModal keeps binding actions together in the header and removes footer duplicates', () => {
  const header = source.match(/fileAssetSelectorHeaderActions[\s\S]*?<\/div>/)?.[0] ?? ''
  const footer = source.match(/<div className="fileAssetSelectorFooter">([\s\S]*?)<\/div>\s*<\/section>/)?.[1] ?? ''
  assert.match(header, /暂不加入[\s\S]*添加到知识包/)
  assert.match(header, /disabled=\{!selectedFileAssetId \|\| bindingLoading \|\| \(loading && !selectedPendingAsset\)\}/)
  assert.doesNotMatch(footer, /暂不加入|添加到知识包/)
})

test('FileAssetSelectorModal copy keeps retry action visible after binding failure', () => {
  assert.match(source, /文件已上传，但加入知识包失败/)
  assert.match(source, /bindingLoading \? '添加中…'/)
  assert.match(source, /bindingError \? '重试加入知识包' : '添加到知识包'/)
  assert.match(source, /bindingError \? `：\$\{bindingError\}`/)
})

test('FileAssetSelectorModal disables linked assets to prevent duplicate PackageFile relations', () => {
  assert.match(source, /linkedFileAssetIds\.has\(asset\.id\)/)
  assert.match(source, /disabled=\{disabled \|\| bindingLoading \|\| deletingId === asset\.id\}/)
  assert.match(source, /已关联/)
  assert.match(source, /onClick=\{\(event\) => \{[\s\S]*event\.stopPropagation\(\)/)
  assert.match(source, /删除文件资产/)
})

test('FileAssetSelectorModal keeps an uploaded auto-selected asset immediately confirmable during refresh', () => {
  assert.match(source, /selectedPendingAsset = Boolean\(pendingAsset && selectedFileAssetId === pendingAsset\.id\)/)
  assert.match(source, /loading && !selectedPendingAsset/)
})
