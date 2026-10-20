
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
import AdminSoldListingsPage from './features/admin/pages/AdminSoldListingsPage'
import AdminFlaggedListingsPage from './features/admin/pages/AdminFlaggedListingsPage'
import AdminReportsPage from './features/admin/pages/AdminReportsPage'
import AdminReportDetailPage from './features/admin/pages/AdminReportDetailPage'
import AdminCollegesPage from './features/admin/pages/AdminCollegesPage'
import AdminCategoriesPage from './features/admin/pages/AdminCategoriesPage'
import AdminSettingsPage from './features/admin/pages/AdminSettingsPage'
import UserPage from './features/auth/pages/UserPage'
import CartPage from './features/cart/pages/CartPage'
import SupportTicketsPage from './features/support/pages/SupportTicketsPage'
import SupportTicketDetailPage from './features/support/pages/SupportTicketDetailPage'
import AdminSupportTicketsPage from './features/admin/pages/AdminSupportTicketsPage'
import ProtectedRoute from './components/common/ProtectedRoute'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected routes – require authentication */}
        <Route
          path="/marketplace"
          element={
            <ProtectedRoute>
              <MarketplacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/create"
          element={
            <ProtectedRoute>
              <MarketplacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/marketplace/:listingId"
          element={
            <ProtectedRoute>
              <ProductDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-listings"
          element={
            <ProtectedRoute>
              <MarketplacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-listings/:listingId"
          element={
            <ProtectedRoute>
              <MyListingDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <ProtectedRoute>
              <CartPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support/tickets"
          element={
            <ProtectedRoute>
              <SupportTicketsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support/tickets/:ticketId"
          element={
            <ProtectedRoute>
              <SupportTicketDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <UserPage />
            </ProtectedRoute>
          }
        />

        {/* Admin routes */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="listings" element={<AdminListingsPage />} />
          <Route path="sold-listings" element={<AdminSoldListingsPage />} />
          <Route path="flagged-listings" element={<AdminFlaggedListingsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="reports/:ticketId" element={<AdminReportDetailPage />} />
          <Route path="support/tickets" element={<AdminSupportTicketsPage />} />
          <Route path="colleges" element={<AdminCollegesPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
