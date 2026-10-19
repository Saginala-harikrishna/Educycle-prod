import Skeleton from '../../../components/common/Skeleton'
import '../AdminPages.css'

/**
 * Skeleton placeholder for the entire Admin shell layout.
 * Shown during initial administrator permission verification.
 * Reference: https://mui.com/material-ui/react-skeleton/
 */
export default function AdminLayoutSkeleton() {
  return (
    <div className="admin-shell" aria-busy="true" aria-label="Verifying admin session">
      {/* Sidebar Skeleton */}
      <aside className="admin-sidebar" aria-hidden="true">
        <div className="admin-sidebar-brand" style={{ paddingBottom: 28 }}>
          <Skeleton variant="text" width={110} height={24} />
          <Skeleton variant="text" width={40} height={10} style={{ marginLeft: 8 }} />
        </div>

        <nav className="admin-sidebar-nav" style={{ gap: 12 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
              }}
            >
              <Skeleton variant="rounded" width={20} height={20} borderRadius={4} />
              <Skeleton variant="text" width={i % 2 === 0 ? 90 : 120} height={14} />
            </div>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', padding: '12px' }}>
          <Skeleton variant="text" width={130} height={13} />
        </div>
      </aside>

      {/* Main Column */}
      <div className="admin-main-column">
        {/* Topbar */}
        <header className="admin-topbar" aria-hidden="true">
          <Skeleton variant="text" width={100} height={14} />
          <div className="admin-topbar-account" style={{ gap: 12 }}>
            <Skeleton variant="circular" width={32} height={32} />
            <Skeleton variant="text" width={110} height={14} />
          </div>
        </header>

        {/* Workspace content placeholder */}
        <main className="admin-workspace" aria-hidden="true">
          {/* Page header */}
          <header className="admin-page-header">
            <Skeleton variant="text" width={80} height={11} style={{ marginBottom: 6 }} />
            <Skeleton variant="text" width={180} height={28} style={{ marginBottom: 8 }} />
            <Skeleton variant="text" width={300} height={14} />
          </header>

          {/* Stats grid */}
          <section className="admin-stats-grid" style={{ marginTop: 24 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <article key={i} className="admin-stat-card" style={{ pointerEvents: 'none' }}>
                <div className="admin-stat-card-top">
                  <Skeleton variant="text" width={90} height={13} />
                  <span className="admin-stat-mark" />
                </div>
                <strong>
                  <Skeleton variant="text" width={64} height={28} style={{ marginBlock: 6 }} />
                </strong>
                <Skeleton variant="text" width={120} height={12} />
              </article>
            ))}
          </section>

          {/* Table / Panel placeholder */}
          <section className="admin-panel" style={{ marginTop: 24, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <Skeleton variant="text" width={140} height={16} />
              <Skeleton variant="rounded" width={200} height={34} borderRadius={6} />
            </div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBlock: 14,
                  borderBottom: '1px solid var(--admin-line)',
                }}
              >
                <Skeleton variant="text" width="30%" height={14} />
                <Skeleton variant="text" width="20%" height={14} />
                <Skeleton variant="text" width="15%" height={14} />
                <Skeleton variant="text" width="10%" height={14} />
              </div>
            ))}
          </section>
        </main>
      </div>
    </div>
  )
}
