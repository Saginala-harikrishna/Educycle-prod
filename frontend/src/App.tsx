
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/common/ProtectedRoute'

const HomePage = lazy(() => import('./features/home/pages/HomePage'))
const MarketplacePage = lazy(() => import('./features/marketplace/pages/MarketplacePage'))
const ProductDetailPage = lazy(() => import('./features/marketplace/pages/ProductDetailPage'))
const MyListingDetailPage = lazy(() => import('./features/marketplace/pages/MyListingDetailPage'))
const LoginPage = lazy(() => import('./features/auth/pages/LoginPage'))
const RegisterPage = lazy(() => import('./features/auth/pages/RegisterPage'))
const AdminLoginPage = lazy(() => import('./features/admin/pages/AdminLoginPage'))
const AdminDashboardPage = lazy(() => import('./features/admin/pages/AdminDashboardPage'))
const AdminLayout = lazy(() => import('./features/admin/layouts/AdminLayout'))
const AdminUsersPage = lazy(() => import('./features/admin/pages/AdminUsersPage'))
const AdminListingsPage = lazy(() => import('./features/admin/pages/AdminListingsPage'))
const AdminSoldListingsPage = lazy(() => import('./features/admin/pages/AdminSoldListingsPage'))
const AdminFlaggedListingsPage = lazy(() => import('./features/admin/pages/AdminFlaggedListingsPage'))
const AdminReportsPage = lazy(() => import('./features/admin/pages/AdminReportsPage'))
const AdminReportDetailPage = lazy(() => import('./features/admin/pages/AdminReportDetailPage'))
const AdminCollegesPage = lazy(() => import('./features/admin/pages/AdminCollegesPage'))
const AdminCategoriesPage = lazy(() => import('./features/admin/pages/AdminCategoriesPage'))
const AdminSettingsPage = lazy(() => import('./features/admin/pages/AdminSettingsPage'))
const UserPage = lazy(() => import('./features/auth/pages/UserPage'))
const CartPage = lazy(() => import('./features/cart/pages/CartPage'))
const SupportTicketsPage = lazy(() => import('./features/support/pages/SupportTicketsPage'))
const SupportTicketDetailPage = lazy(() => import('./features/support/pages/SupportTicketDetailPage'))
const AdminSupportTicketsPage = lazy(() => import('./features/admin/pages/AdminSupportTicketsPage'))

function PageLoader() {
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 32,
      }}
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <div className="page-loader-spinner" />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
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
    </Suspense>
  </BrowserRouter>
  )
}

export default App
