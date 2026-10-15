import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import '@carbon/styles/css/styles.css'
import './index.css'
import App from './App.tsx'
import { queryClient } from './lib/queryClient'
import { CartProvider } from './features/cart/context/CartContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <App />
      </CartProvider>
    </QueryClientProvider>
  </StrictMode>,
)
