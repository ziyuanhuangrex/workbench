const SUCCESSFUL_SEARCH_STATUSES = new Set(['success', 'empty'])

export function createSearchNavigationIntent({ keyword, hasStructuredFilters, token }) {
  const normalizedKeyword = String(keyword ?? '').trim()
  if (!normalizedKeyword || hasStructuredFilters) return null

  return { keyword: normalizedKeyword, token }
}

export function shouldNavigateToSearchResults({
  intent,
  keyword,
  status,
  requestSeq,
  latestRequestSeq,
  page,
}) {
  return Boolean(
    intent
    && intent.keyword === String(keyword ?? '').trim()
    && SUCCESSFUL_SEARCH_STATUSES.has(status)
    && requestSeq === latestRequestSeq
    && page === 1,
  )
}
