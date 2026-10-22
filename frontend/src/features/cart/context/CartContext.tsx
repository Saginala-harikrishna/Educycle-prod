import type { ReactNode } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { Cart } from '../types/cart'
import { CartContext, cartQueryKey } from './cartContextValue'
import { apiFetch } from '../../../lib/api'

async function requestCart<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(
      typeof result?.detail === 'string'
        ? result.detail
        : response.status === 401
          ? 'Sign in to use your cart.'
          : `Cart request failed (${response.status}).`,
    )
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function CartProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const cartQuery = useQuery<Cart>({
    queryKey: cartQueryKey,
    queryFn: () => requestCart<Cart>('/cart'),
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const addMutation = useMutation({
    mutationFn: (listingId: string) =>
      requestCart<Cart>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ listing_id: listingId }),
      }),
    onSuccess: (cart) => queryClient.setQueryData(cartQueryKey, cart),
  })

  const removeMutation = useMutation({
    mutationFn: (itemId: string) =>
      requestCart<void>(`/cart/items/${itemId}`, { method: 'DELETE' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  })

  const clearMutation = useMutation({
    mutationFn: () =>
      requestCart<void>('/cart', { method: 'DELETE' }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  })

  const error = cartQuery.error instanceof Error
    ? cartQuery.error.message
    : ''

  return (
    <CartContext.Provider
      value={{
        cart: cartQuery.data,
        count: cartQuery.data?.items.length ?? 0,
        isLoading: cartQuery.isLoading,
        error,
        addItem: (listingId) => addMutation.mutateAsync(listingId),
        removeItem: (itemId) => removeMutation.mutateAsync(itemId),
        clearCart: () => clearMutation.mutateAsync(),
        refetch: () => { void cartQuery.refetch() },
      }}
    >
      {children}
    </CartContext.Provider>
  )
}