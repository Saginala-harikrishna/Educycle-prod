
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import HomePage from './features/home/pages/HomePage'
import MarketplacePage from './features/marketplace/pages/MarketplacePage'
import ProductDetailPage from './features/marketplace/pages/ProductDetailPage'
import MyListingDetailPage from './features/marketplace/pages/MyListingDetailPage'
import LoginPage from './features/auth/pages/LoginPage'
import RegisterPage from './features/auth/pages/RegisterPage'
import AdminLoginPage from './features/admin/pages/AdminLoginPage'
import AdminDashboardPage from './features/admin/pages/AdminDashboardPage'
import AdminLayout from './features/admin/layouts/AdminLayout'
import AdminUsersPage from './features/admin/pages/AdminUsersPage'
import AdminListingsPage from './features/admin/pages/AdminListingsPage'
import AdminReportsPage from './features/admin/pages/AdminReportsPage'
import AdminCollegesPage from './features/admin/pages/AdminCollegesPage'
import AdminCategoriesPage from './features/admin/pages/AdminCategoriesPage'
import AdminSettingsPage from './features/admin/pages/AdminSettingsPage'
import UserPage from './features/auth/pages/UserPage'
import CartPage from './features/cart/pages/CartPage'
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/marketplace/:listingId" element={<ProductDetailPage />} />
        <Route path="/marketplace/create" element={<MarketplacePage />} />
        <Route path="/my-listings" element={<MarketplacePage />} />
        <Route path="/my-listings/:listingId" element={<MyListingDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="listings" element={<AdminListingsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="colleges" element={<AdminCollegesPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
        <Route path="/profile" element={<UserPage />} />
      
      </Routes>
    </BrowserRouter>
  )
}

export default App
