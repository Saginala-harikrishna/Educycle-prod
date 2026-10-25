import Skeleton from '../../../components/common/Skeleton'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import '../pages/UserPage.css'

/**
 * Skeleton placeholder matching the exact layout of the User Profile page (UserPage).
 * Reference: https://mui.com/material-ui/react-skeleton/
 */
export default function UserProfileSkeleton({ embedded = false }: { embedded?: boolean }) {
  return (
    <main
      className={`user-page${embedded ? ' is-marketplace-embedded' : ''}`}
      aria-busy="true"
      aria-label="Loading profile"
    >
      {/* Top Header */}
      {!embedded && (
        <header className="user-page-header">
          <span className="user-back-link" style={{ opacity: 0.6 }}>
            <ArrowBackOutlinedIcon />
            Back to marketplace
          </span>
          <span className="user-page-brand">
            EduCycle<span>.</span>
          </span>
        </header>
      )}

      <div className="user-profile-container">
        {/* Page Heading */}
        <div className="user-page-heading">
          <Skeleton variant="text" width={110} height={12} style={{ marginBottom: 14 }} />
          <Skeleton variant="text" width={220} height={38} style={{ marginBottom: 14 }} />
          <Skeleton variant="text" width={380} height={14} />
        </div>

        {/* Hero Section */}
        <section className="user-profile-hero" aria-hidden="true">
          <Skeleton variant="circular" width={104} height={104} />

          <div className="user-hero-details" style={{ flex: 1 }}>
            <Skeleton variant="text" width="40%" height={28} style={{ marginBottom: 8 }} />
            <Skeleton variant="text" width="30%" height={14} style={{ marginBottom: 18 }} />
            <div className="user-account-badges">
              <Skeleton variant="rounded" width={90} height={24} borderRadius={12} />
              <Skeleton variant="rounded" width={130} height={24} borderRadius={12} />
            </div>
            <Skeleton
              variant="rounded"
              width={140}
              height={38}
              borderRadius={4}
              style={{ marginTop: 24 }}
            />
          </div>
        </section>

        {/* Personal Info Grid */}
        <section className="user-info-section" aria-hidden="true">
          <div className="user-section-heading">
            <Skeleton variant="text" width={180} height={24} style={{ marginBottom: 8 }} />
            <Skeleton variant="text" width={280} height={13} />
          </div>

          <div className="user-info-grid">
            {Array.from({ length: 4 }).map((_, index) => (
              <article className="user-info-card" key={index} style={{ pointerEvents: 'none' }}>
                <Skeleton variant="circular" width={40} height={40} />
                <div style={{ flex: 1 }}>
                  <Skeleton variant="text" width={70} height={11} style={{ marginBottom: 8 }} />
                  <Skeleton variant="text" width="75%" height={16} />
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Account Note Box */}
        <section className="user-account-note" aria-hidden="true">
          <Skeleton variant="circular" width={40} height={40} />
          <div style={{ flex: 1 }}>
            <Skeleton variant="text" width={200} height={18} style={{ marginBottom: 8 }} />
            <Skeleton variant="text" width="90%" height={13} style={{ marginBottom: 5 }} />
            <Skeleton variant="text" width="60%" height={13} />
          </div>
        </section>

        {/* Footer */}
        <footer className="user-profile-footer" aria-hidden="true">
          <Skeleton variant="text" width={180} height={13} />
          <Skeleton variant="text" width={120} height={13} />
        </footer>
      </div>
    </main>
  )
}
