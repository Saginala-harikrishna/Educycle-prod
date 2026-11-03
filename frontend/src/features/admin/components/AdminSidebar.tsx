import { NavLink } from 'react-router-dom'
import DashboardIcon from '@mui/icons-material/Dashboard';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import SortIcon from '@mui/icons-material/Sort';
import SettingsIcon from '@mui/icons-material/Settings';
import DonutLargeIcon from '@mui/icons-material/DonutLarge';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import FlagIcon from '@mui/icons-material/Flag';
import ReportGmailerrorredIcon from '@mui/icons-material/ReportGmailerrorred';
import QueryStatsIcon from '@mui/icons-material/QueryStats';
const navigation = [
  { to: '/admin', label: 'Overview', end: true, icon: <DashboardIcon /> },
  { to: '/admin/users', label: 'Users', icon: <PersonIcon /> },
  { to: '/admin/listings', label: 'Active Listings', icon: <SortIcon /> },
  { to: '/admin/sold-listings', label: 'Sold Listings', icon: <CurrencyRupeeIcon /> },
  { to: '/admin/flagged-listings', label: 'Flagged Listings', icon: <FlagIcon /> },
  { to: '/admin/support/tickets', label: 'Support tickets', icon: <ReportGmailerrorredIcon /> },
  { to: '/admin/monitoring', label: 'Monitoring', icon: <QueryStatsIcon /> },
  { to: '/admin/colleges', label: 'Colleges', icon: <SchoolIcon /> },
  { to: '/admin/categories', label: 'Categories', icon: <DonutLargeIcon /> },
  { to: '/admin/settings', label: 'Settings', icon: <SettingsIcon /> },
]

export default function AdminSidebar() {
  return (
    <aside className="admin-sidebar">
      <NavLink className="admin-sidebar-brand" to="/admin">
        EduCycle<span>.</span>
        <small>ADMIN</small>
      </NavLink>
      <nav aria-label="Admin navigation" className="admin-sidebar-nav">
        {navigation.map(({ to, label, icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `admin-nav-link${isActive ? ' is-active' : ''}`
            }
          >
            <span aria-hidden="true">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
      <NavLink className="admin-sidebar-return" to="/marketplace">
        <span aria-hidden="true">↗</span> View marketplace
      </NavLink>
    </aside>
  )
}