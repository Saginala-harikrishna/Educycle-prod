export type PaginationParams = {
  limit: number
  offset: number
}

const defaultPagination: PaginationParams = { limit: 100, offset: 0 }

export const queryKeys = {
  currentUser: ['currentUser'] as const,
  cart: ['cart'] as const,
  listings: {
    all: ['listings'] as const,
    marketplace: (params: PaginationParams = defaultPagination) =>
      ['listings', 'marketplace', params] as const,
    mine: (params: PaginationParams = defaultPagination) =>
      ['listings', 'mine', params] as const,
    detail: (id: string) => ['listings', 'detail', id] as const,
  },
  reference: {
    colleges: ['colleges'] as const,
    categories: ['categories'] as const,
  },
  admin: {
    all: ['admin'] as const,
    profile: ['admin', 'profile'] as const,
    dashboard: ['admin', 'dashboard'] as const,
    users: ['admin', 'users'] as const,
    listings: (view: 'all' | 'sold' | 'flagged') =>
      ['admin', 'listings', view] as const,
    colleges: ['admin', 'colleges'] as const,
    categories: ['admin', 'categories'] as const,
    supportTickets: ['admin', 'support-tickets'] as const,
    supportTicket: (id: string) => ['admin', 'support-tickets', id] as const,
  },
  support: {
    all: ['support-tickets'] as const,
    mine: ['support-tickets', 'mine'] as const,
    ticket: (id: string) => ['support-tickets', 'mine', id] as const,
  },
} as const