import { createContext } from 'react'
import type { Cart } from '../types/cart'
import { queryKeys } from '../../../lib/queryKeys'

export type CartContextValue = {
  cart: Cart | undefined
  count: number
  isLoading: boolean
  error: string
  addItem: (listingId: string) => Promise<Cart>
  removeItem: (itemId: string) => Promise<void>
  clearCart: () => Promise<void>
  refetch: () => void
}

export const cartQueryKey = queryKeys.cart
export const CartContext = createContext<CartContextValue | null>(null)