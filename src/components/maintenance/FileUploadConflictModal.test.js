import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('./FileUploadConflictModal.jsx', import.meta.url), 'utf8')

test('upload conflict modal presents candidates and explicit skip/replace actions', () => {
  assert.match(source, /发现同名同类型文件/)
  assert.match(source, /currentFileName/)
  assert.match(source, /versionCount/)
  assert.match(source, /packageFileCount/)
  assert.match(source, /忽略并继续上传/)
  assert.match(source, /替换现有文件/)
})

test('upload conflict modal requires an explicit candidate before replacement', () => {
  assert.match(source, /disabled=\{!selectedFileAssetId \|\| loading\}/)
  assert.match(source, /type="radio"/)
})

test('upload conflict modal is layered above the upload dialog', () => {
  const styles = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8')

  assert.match(styles, /\.nestedModalBackdrop\s*\{[^}]*z-index:1200/s)
})

test('candidate cards use a compact radio column and full-width file details', () => {
  const styles = readFileSync(new URL('../../styles.css', import.meta.url), 'utf8')

  assert.match(source, /className="fileUploadConflictRadio"/)
  assert.match(source, /className="fileUploadConflictCandidateContent"/)
  assert.match(source, /MIME：/)
  assert.match(styles, /grid-template-columns:20px minmax\(0,1fr\)/)
  assert.match(styles, /\.fileUploadConflictCandidates \.fileUploadConflictRadio\s*\{[^}]*inline-size:18px[^}]*min-height:18px/s)
  assert.match(styles, /\.fileUploadConflictCandidateContent\s*\{[^}]*min-width:0/s)
  assert.match(styles, /\.fileUploadConflictMime\s*\{[^}]*overflow-wrap:anywhere/s)
})
