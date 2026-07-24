import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('knowledge package favorite and expand remain independent behavioral controls', async () => {
  const source = await readFile(new URL('./ResultPanel.jsx', import.meta.url), 'utf8')
  assert.equal(source.includes('className="resultActions knowledgePackageActions"'), true)
  assert.equal(source.includes('className="favoriteActionButton"'), true)
  assert.equal(source.includes('onClick={() => onToggleFavorite?.(item)}'), true)
  assert.equal(source.includes('disabled={favoritePendingIds.includes(item.id)}'), true)
  assert.equal(source.includes('aria-pressed={favorites.some'), true)
  assert.equal(source.includes('className="expandPackageButton"'), true)
  assert.equal(source.includes('onClick={() => togglePackage(item)}'), true)
  assert.equal(source.includes('aria-expanded={isExpanded}'), true)
  assert.equal(source.includes("isExpanded ? '收起' : '展开'"), true)
})

test('knowledge package actions use a flex gap and keep complete independent rounding', async () => {
  const css = await readFile(new URL('../../styles.css', import.meta.url), 'utf8')
  const layoutStart = css.indexOf('.knowledgePackageActions {')
  const layoutBlock = css.slice(layoutStart, css.indexOf('}', layoutStart) + 1)
  const buttonStart = css.indexOf('.knowledgePackageActions button {')
  const buttonBlock = css.slice(buttonStart, css.indexOf('}', buttonStart) + 1)

  assert.notEqual(layoutStart, -1)
  assert.equal(layoutBlock.includes('gap:10px'), true)
  assert.equal(layoutBlock.includes('margin-left'), false)
  assert.equal(layoutBlock.includes('margin-right'), false)
  assert.notEqual(buttonStart, -1)
  assert.equal(buttonBlock.includes('border-radius:8px'), true)
})
