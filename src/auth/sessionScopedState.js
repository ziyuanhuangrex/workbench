export function getExpiredSessionViewState() {
  return {
    activePage: 'workbench',
    favorites: [],
    recentUsage: [],
    favoritePendingIds: [],
    focusedPackageId: null,
    managedPackages: [],
    searchState: {
      status: 'unauthorized',
      items: [],
      error: '登录状态已失效，请重新登录。',
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    },
  }
}
