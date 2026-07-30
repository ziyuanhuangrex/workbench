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
  assert.equal(layoutBlock.includes('flex-wrap:nowrap'), true)
  assert.equal(layoutBlock.includes('grid-area:actions'), true)
  assert.equal(layoutBlock.includes('margin-left'), false)
  assert.equal(layoutBlock.includes('margin-right'), false)
  assert.notEqual(buttonStart, -1)
  assert.equal(buttonBlock.includes('border-radius:8px'), true)
})

test('matched file explanation separates search title, current version file and real match fields', async () => {
  const source = await readFile(new URL('./ResultPanel.jsx', import.meta.url), 'utf8')

  assert.equal(source.includes('match.searchTitle?.trim()'), true)
  assert.equal(source.includes('match.currentFileName?.trim()'), true)
  assert.equal(source.includes('searchTitle !== currentFileName'), true)
  assert.equal(source.includes('<b>检索标题：</b>'), true)
  assert.equal(source.includes('<b>当前文件：</b>'), true)
  assert.equal(source.includes('<b>文件类型：</b>'), true)
  assert.equal(source.includes('<b>命中原因：</b>{match.matchFields.join'), true)
  assert.equal(source.includes('key={match.packageFileId}'), true)
})

test('result layout assigns independent content, hit summary and action areas for long names', async () => {
  const css = await readFile(new URL('../../styles.css', import.meta.url), 'utf8')

  assert.equal(css.includes('"main meta actions"'), true)
  assert.equal(css.includes('"hit hit actions"'), true)
  assert.equal(css.includes('grid-template-areas:"main" "meta" "hit" "actions"'), true)
  assert.equal(css.includes('overflow-wrap:anywhere'), true)
  assert.equal(css.includes('.searchHitItem'), true)
})

test('result panel scrolls only for an accepted submitted-search navigation key', async () => {
  const source = await readFile(new URL('./ResultPanel.jsx', import.meta.url), 'utf8')

  assert.equal(source.includes("searchStatus === 'loading'"), true)
  assert.equal(source.includes('navigationSawLoadingRef.current = true'), true)
  assert.equal(source.includes('handledNavigationTokenRef.current === resultNavigationIntent.token'), true)
  assert.equal(source.includes('shouldNavigateToSearchResults({'), true)
  assert.equal(source.includes("window.matchMedia?.('(prefers-reduced-motion: reduce)').matches"), true)
  assert.equal(source.includes("behavior: reduceMotion ? 'auto' : 'smooth'"), true)
  assert.equal(source.includes('resultPanelRef.current?.scrollIntoView'), true)
  assert.equal(source.includes('ref={resultPanelRef}'), true)
})

test('search page removes pseudo recommendation UI and uses a concise empty state', async () => {
  const [resultSource, workbenchSource, mainSource, css] = await Promise.all([
    readFile(new URL('./ResultPanel.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../../pages/WorkbenchPage.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../../main.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../../styles.css', import.meta.url), 'utf8'),
  ])
  const combinedSource = `${resultSource}\n${workbenchSource}\n${mainSource}`

  assert.equal(combinedSource.includes('AI 推荐'), false)
  assert.equal(combinedSource.includes('Recommendation Layer'), false)
  assert.equal(combinedSource.includes('RecommendationPanel'), false)
  assert.equal(combinedSource.includes('recommendationService'), false)
  assert.equal(resultSource.includes("title={hasAnyFilter ? '暂未找到相关知识包'"), true)
  assert.equal(resultSource.includes("? '请尝试更换关键词。'"), true)
  assert.equal(css.includes('.aiRecommendationLayer'), false)
  assert.equal(css.includes('.recommendationPanel'), false)
})

test('result file cards expose preview loading without removing download fallback', async () => {
  const source = await readFile(new URL('./ResultPanel.jsx', import.meta.url), 'utf8')

  assert.equal(source.includes('previewPendingIds.includes(getFilePreviewKey(document))'), true)
  assert.equal(source.includes("? '预览中...' : '预览'"), true)
  assert.equal(source.includes('onOpenDocument(item, document)'), true)
})
