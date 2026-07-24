export const FILE_UPLOAD_STAGE_LABELS = {
  idle: '待选择文件', ready: '待上传', initializing: '正在初始化上传', uploading: '正在上传文件',
  completing: '正在完成上传', completed: '上传成功', failed: '上传失败',
}

export const isFileUploadBusy = (stage) => ['initializing', 'uploading', 'completing'].includes(stage)

export function getFileUploadModalState({ draft, stage, error = '' }) {
  const file = draft.file ?? null
  const busy = isFileUploadBusy(stage)
  const isNewVersion = Boolean(draft.targetFileAssetId)
  const displayStage = stage === 'idle' && file ? 'ready' : stage
  return {
    file, busy, isNewVersion, displayStage, canSubmit: Boolean(file) && !busy, canClose: !busy,
    title: isNewVersion ? '上传新版本' : '上传新文件',
    statusLabel: error ? FILE_UPLOAD_STAGE_LABELS.failed : FILE_UPLOAD_STAGE_LABELS[displayStage] ?? displayStage,
  }
}

export function acceptSelectedUploadFile(event, onChange) {
  const file = event.target.files?.[0] ?? null
  onChange('file', file)
  event.target.value = ''
  return file
}
