
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/common/ProtectedRoute'
import Skeleton from './components/common/Skeleton'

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
const AdminSupportTicketDetailPage = lazy(() => import('./features/admin/pages/AdminReportDetailPage'))
const AdminCollegesPage = lazy(() => import('./features/admin/pages/AdminCollegesPage'))
const AdminCategoriesPage = lazy(() => import('./features/admin/pages/AdminCategoriesPage'))
const AdminSettingsPage = lazy(() => import('./features/admin/pages/AdminSettingsPage'))
const AdminMonitoringPage = lazy(() => import('./features/admin/pages/monitoring/AdminMonitoringPage'))
const CartPage = lazy(() => import('./features/cart/pages/CartPage'))
const SupportTicketsPage = lazy(() => import('./features/support/pages/SupportTicketsPage'))
const SupportTicketDetailPage = lazy(() => import('./features/support/pages/SupportTicketDetailPage'))
const AdminSupportTicketsPage = lazy(() => import('./features/admin/pages/AdminSupportTicketsPage'))

function PageLoader() {
  return (
    <main
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      style={{ minHeight: '100vh', background: '#fff' }}
    >
      <header
        aria-hidden="true"
        style={{
          height: 64,
          padding: '0 max(24px, calc((100vw - 1200px) / 2))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #eeeeee',
        }}
      >
        <Skeleton variant="rounded" width={112} height={24} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Skeleton variant="rounded" width={80} height={16} />
          <Skeleton variant="circular" width={34} height={34} />
        </div>
      </header>
      <div
        aria-hidden="true"
        style={{ width: 'min(100% - 48px, 1200px)', margin: '0 auto', padding: '40px 0' }}
      >
        <Skeleton variant="text" width={112} height={13} style={{ marginBottom: 12 }} />
        <Skeleton variant="text" width="min(320px, 80%)" height={34} style={{ marginBottom: 12 }} />
        <Skeleton variant="text" width="min(440px, 95%)" height={16} style={{ marginBottom: 32 }} />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
            gap: 20,
          }}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} style={{ border: '1px solid #eeeeee', overflow: 'hidden' }}>
              <Skeleton variant="rectangular" width="100%" height={150} />
              <div style={{ display: 'grid', gap: 10, padding: 14 }}>
                <Skeleton variant="text" width="42%" height={12} />
                <Skeleton variant="text" width="88%" height={17} />
                <Skeleton variant="text" width="64%" height={14} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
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
              <MarketplacePage />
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
          <Route path="support/tickets" element={<AdminSupportTicketsPage />} />
          <Route path="support/tickets/:ticketId" element={<AdminSupportTicketDetailPage />} />
          <Route path="colleges" element={<AdminCollegesPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="monitoring" element={<AdminMonitoringPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
  )
}

export default App
