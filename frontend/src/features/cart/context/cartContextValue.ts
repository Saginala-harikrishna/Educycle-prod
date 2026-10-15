import { createContext } from 'react'
import type { Cart } from '../types/cart'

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

export const cartQueryKey = ['cart'] as const
export const CartContext = createContext<CartContextValue | null>(null)