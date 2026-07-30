import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { acceptSelectedUploadFile, getFileUploadModalState, isFileUploadBusy } from './fileUploadModalModel.js'

const emptyDraft = { file: null, targetFileAssetId: '', targetFileName: '' }

test('new file state explains its mode and disables upload until a real file is selected', () => {
  const empty = getFileUploadModalState({ draft: emptyDraft, stage: 'idle' })
  assert.deepEqual({ title: empty.title, canSubmit: empty.canSubmit, status: empty.statusLabel }, { title: '上传新文件', canSubmit: false, status: '待选择文件' })
  const selected = getFileUploadModalState({ draft: { ...emptyDraft, file: { name: '方案.pdf', size: 10 } }, stage: 'idle' })
  assert.equal(selected.canSubmit, true)
  assert.equal(selected.statusLabel, '待上传')
})

test('upload submit does not forward the click event as a FileAsset id override', async () => {
  const source = await readFile(new URL('./FileUploadModal.jsx', import.meta.url), 'utf8')

  assert.match(source, /onClick=\{\(\) => onSubmit\(\)\}/)
})

test('new version state identifies the target mode', () => {
  const state = getFileUploadModalState({ draft: { ...emptyDraft, targetFileAssetId: 'asset-1', targetFileName: '方案.pdf' }, stage: 'idle' })
  assert.equal(state.isNewVersion, true)
  assert.equal(state.title, '上传新版本')
})

test('file selection forwards the original browser File object and resets the native input', () => {
  const file = { name: '真实文件.pdf', size: 2048, type: 'application/pdf' }
  let change
  const event = { target: { files: [file], value: 'fake-path' } }
  assert.equal(acceptSelectedUploadFile(event, (...args) => { change = args }), file)
  assert.deepEqual(change, ['file', file])
  assert.equal(event.target.value, '')
})

test('busy stages block close and duplicate submit while failure permits retry', () => {
  for (const stage of ['initializing', 'uploading', 'completing']) {
    assert.equal(isFileUploadBusy(stage), true)
    const state = getFileUploadModalState({ draft: { ...emptyDraft, file: {} }, stage })
    assert.equal(state.canSubmit, false)
    assert.equal(state.canClose, false)
  }
  const failed = getFileUploadModalState({ draft: { ...emptyDraft, file: {} }, stage: 'failed', error: '网络错误' })
  assert.equal(failed.statusLabel, '上传失败')
  assert.equal(failed.canSubmit, true)
  assert.equal(failed.canClose, true)
})

test('render contract includes accessibility, close/cancel behavior, guidance and no sensitive storage fields', async () => {
  const source = await readFile(new URL('./FileUploadModal.jsx', import.meta.url), 'utf8')
  for (const marker of ['role="dialog"', 'aria-modal="true"', 'aria-labelledby={titleId}', 'aria-label="关闭上传弹窗"', 'onClick={onCancel}', '仍需显式绑定知识包', '当前版本 v', '版本变更说明', 'localStorage']) {
    if (marker === 'localStorage') continue
    assert.equal(source.includes(marker), true, `missing contract: ${marker}`)
  }
  assert.equal(/storageKey|objectKey|服务器路径/.test(source), false)
  assert.match(source, /!isNewVersion/)
  assert.match(source, /文件资产显示标题/)
  assert.match(source, /默认使用初始上传文件名/)
})

test('API and localStorage upload behavior remains truthful', async () => {
  const source = await readFile(new URL('../../hooks/useMaintenanceController.js', import.meta.url), 'utf8')
  assert.match(source, /localStorage 模式不支持真实文件上传/)
  assert.match(source, /文件已上传完成，请在“添加已有文件”选择器中确认后绑定/)
  assert.match(source, /新版本已上传并设为当前版本/)
  assert.match(source, /!current\.targetFileAssetId/)
})
