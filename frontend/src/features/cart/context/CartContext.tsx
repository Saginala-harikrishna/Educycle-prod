import { useEffect, type ReactNode } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { Cart } from '../types/cart'
import { CartContext, cartQueryKey } from './cartContextValue'
import { apiFetch } from '../../../lib/api'
import {
  currentUserQueryKey,
  fetchCurrentUser,
  type CurrentUser,
} from '../../../lib/currentUser'
import { getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'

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
  const { data: currentUser } = useQuery<CurrentUser | null>({
    queryKey: currentUserQueryKey,
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    enabled: false,
  })
  const cartQuery = useQuery<Cart>({
    queryKey: cartQueryKey,
    queryFn: ({ signal }) => requestCart<Cart>('/cart', { signal }),
    enabled: Boolean(currentUser),
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (currentUser === null) {
      queryClient.removeQueries({ queryKey: cartQueryKey, exact: true })
    }
  }, [currentUser, queryClient])

  const addMutation = useMutation({
    mutationFn: (listingId: string) =>
      requestCart<Cart>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ listing_id: listingId }),
      }),
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (cart, _listingId, context) => {
      if (context && isCurrentSession(context.sessionGeneration)) {
        queryClient.setQueryData(cartQueryKey, cart)
      }
    },
  })

  const removeMutation = useMutation({
    mutationFn: (itemId: string) =>
      requestCart<void>(`/cart/items/${itemId}`, { method: 'DELETE' }),
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (_result, _itemId, context) => {
      if (context && isCurrentSession(context.sessionGeneration)) {
        return queryClient.invalidateQueries({ queryKey: cartQueryKey })
      }
    },
  })

  const clearMutation = useMutation({
    mutationFn: () =>
      requestCart<void>('/cart', { method: 'DELETE' }),
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (_result, _variables, context) => {
      if (context && isCurrentSession(context.sessionGeneration)) {
        return queryClient.invalidateQueries({ queryKey: cartQueryKey })
      }
    },
  })

  const error = cartQuery.error instanceof Error
    ? cartQuery.error.message
    : ''

  return (
    <CartContext.Provider
      value={{
        cart: currentUser ? cartQuery.data : undefined,
        count: currentUser ? cartQuery.data?.items.length ?? 0 : 0,
        isLoading: Boolean(currentUser) && cartQuery.isLoading,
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