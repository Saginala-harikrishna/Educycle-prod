
import { Link } from 'react-router-dom'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminStatCard from '../components/AdminStatCard'
import { useAdminDashboard } from '../hooks/useAdminDashboard'
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import PeopleIcon from '@mui/icons-material/People';
import SortIcon from '@mui/icons-material/Sort';
import SchoolIcon from '@mui/icons-material/School';
export default function AdminDashboardPage() {
  const { stats, loading, error } = useAdminDashboard()

  return (
    <>
      <AdminPageHeader
        eyebrow="OVERVIEW"
        title="Dashboard"
        description="A live snapshot of your campus marketplace."
      />

      {error && (
        <p className="admin-inline-error" role="alert">
          {error}
        </p>
      )}

      <section className="admin-stats-grid" aria-label="Marketplace totals">
        <AdminStatCard
          label="Sold value"
          value={
            <>
              <CurrencyRupeeIcon
                sx={{ fontSize: '1em', verticalAlign: 'middle' }}
              />
              {' '}
              {Number(stats?.sold_value ?? 0).toLocaleString('en-IN')}
            </>
          }
          detail="Across all campuses"
          tone="blue"
          loading={loading}
        />

        <AdminStatCard
          label="Registered users"
          value={stats?.number_of_users ?? 0}
          detail="Across all campuses"
          tone="blue"
          loading={loading}
        />

        <AdminStatCard
          label="Active listings"
          value={stats?.number_of_listings ?? 0}
          detail="Items in the marketplace"
          tone="green"
          loading={loading}
        />

        <AdminStatCard
          label="Reports"
          value={stats?.number_of_reports ?? 0}
          detail="Submitted by members"
          tone="red"
          loading={loading}
        />
      </section>

      <section className="admin-panel admin-shortcuts-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="admin-page-eyebrow">QUICK ACCESS</p>
            <h2>Manage the marketplace</h2>
          </div>
        </div>

        <div className="admin-shortcuts">
          <Link to="/admin/users">
            <span><PeopleIcon /></span>
            <strong>Review users</strong>
            <small>Manage account access</small>
            <b aria-hidden="true">→</b>
          </Link>

          <Link to="/admin/listings">
            <span><SortIcon /></span>
            <strong>Browse listings</strong>
            <small>See current marketplace items</small>
            <b aria-hidden="true">→</b>
          </Link>

          <Link to="/admin/colleges">
            <span><SchoolIcon /></span>
            <strong>Add a college</strong>
            <small>Expand campus coverage</small>
            <b aria-hidden="true">→</b>
          </Link>
        </div>
      </section>
    </>
  )
}
