import { Search } from '@carbon/react'
import '@carbon/styles/css/styles.css'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ReportGmailerrorredIcon from '@mui/icons-material/ReportGmailerrorred'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import StoreIcon from '@mui/icons-material/Store';
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useCurrentUser } from '../hooks/useCurrentUserName'
import useCart from '../../cart/hooks/useCart'
import Skeleton from '../../../components/common/Skeleton'

type MarketplaceHeaderProps = {
  search: string
  onSearchChange: (value: string) => void
  searchLabel?: string
  searchPlaceholder?: string
}

export default function MarketplaceHeader({
  search,
  onSearchChange,
  searchLabel = 'Search marketplace',
  searchPlaceholder = 'Search textbooks, electronics, lab equipment...',
}: MarketplaceHeaderProps) {
  const navigate = useNavigate()
  const { userName, isLoading } = useCurrentUser()
  const { count: cartCount } = useCart()

  return (
    <header className="market-header">
      <Link to="/" className="market-brand">
        EduCycle<span>.</span>
      </Link>

      <div className="market-header-search">
        <Search
          closeButtonLabelText="Clear search input"
          id="marketplace-search"
          labelText={searchLabel}
          placeholder={searchPlaceholder}
          size="md"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
        />
      </div>

      <nav className="market-header-actions" aria-label="Marketplace actions">
        <NavLink
          to="/marketplace"
          end
          className={({ isActive }) =>
            `market-header-action${isActive ? ' is-active' : ''}`
          }
          aria-label="Marketplace"
          title="Marketplace"
        >
          <StoreIcon />
          <span>Marketplace</span>
        </NavLink>

        <NavLink
          to="/my-listings"
          className={({ isActive }) =>
            `market-header-action my-listings-action${isActive ? ' is-active' : ''}`
          }
          aria-label="My listings"
          title="My listings"
        >
          <DescriptionOutlinedIcon />
          <span>My Listings</span>
        </NavLink>

        

        <NavLink
          to="/support/tickets"
          className={({ isActive }) =>
            `market-header-action${isActive ? ' is-active' : ''}`
          }
          aria-label="Support tickets"
          title="Support tickets"
        >
          <ReportGmailerrorredIcon />
          <span>Support</span>
        </NavLink>
        <NavLink
          to="/cart"
          className={({ isActive }) =>
            `market-header-action${isActive ? ' is-active' : ''}`
          }
          aria-label={`Shopping cart${cartCount ? `, ${cartCount} items` : ''}`}
        >
          <span className="market-cart-icon">
            <ShoppingCartOutlinedIcon />
            {cartCount > 0 && (
              <span className="market-cart-badge">{cartCount}</span>
            )}
          </span>
          <span className="cart-label">Cart</span>
        </NavLink>
        <button
          type="button"
          className="market-profile-button"
          aria-label={isLoading ? 'Loading profile...' : userName ? `Signed in as ${userName}` : 'Sign in'}
          title={isLoading ? 'Loading profile...' : userName ?? 'Sign in'}
          onClick={() => {
            if (!isLoading) navigate(userName ? '/profile' : '/login')
          }}
          disabled={isLoading}
        >
          <PersonOutlineOutlinedIcon />
          {isLoading ? (
            <Skeleton variant="text" width={65} height={14} style={{ display: 'inline-block' }} />
          ) : (
            <span className="market-profile-name">{userName ?? 'Sign in'}</span>
          )}
        </button>
      </nav>
    </header>
  )
}