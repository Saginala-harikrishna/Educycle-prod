import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'
import { queryClient } from './lib/queryClient'
import SessionCacheSync from './lib/SessionCacheSync'
import { CartProvider } from './features/cart/context/CartContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionCacheSync>
        <CartProvider>
          <App />
        </CartProvider>
      </SessionCacheSync>
    </QueryClientProvider>
  </StrictMode>,
)
