export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<TItem> {
  items: TItem[]
  pagination: PaginationMeta
}

export function getTotalPages(total: number, pageSize: number): number {
  if (total <= 0) {
    return 0
  }

  return Math.ceil(total / pageSize)
}

export function createPaginatedResponse<TItem>(
  items: TItem[],
  page: number,
  pageSize: number,
  total: number,
): PaginatedResponse<TItem> {
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: getTotalPages(total, pageSize),
    },
  }
}
