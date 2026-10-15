export const listingKeys = {
  all: ['listings'] as const,

  marketplace: () => ['listings', 'marketplace'] as const,

  mine: () => ['listings', 'mine'] as const,

  detail: (id: string) => ['listings', 'detail', id] as const,
}
