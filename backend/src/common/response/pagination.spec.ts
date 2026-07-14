import { createPaginatedResponse, getTotalPages } from './pagination'

describe('pagination response helpers', () => {
  it('returns zero total pages when total is zero', () => {
    expect(getTotalPages(0, 20)).toBe(0)
  })

  it('rounds total pages up', () => {
    expect(getTotalPages(21, 20)).toBe(2)
  })

  it('creates a stable paginated response', () => {
    expect(createPaginatedResponse([], 1, 20, 0)).toEqual({
      items: [],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 0,
        totalPages: 0,
      },
    })
  })
})
