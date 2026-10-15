import { Search } from '@carbon/react'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import useCurrentUserName from '../hooks/useCurrentUserName'
import useCart from '../../cart/hooks/useCart'

type MarketplaceHeaderProps = {
  search: string
  onSearchChange: (value: string) => void
}

export default function MarketplaceHeader({
  search,
  onSearchChange,
}: MarketplaceHeaderProps) {
  const navigate = useNavigate()
  const userName = useCurrentUserName()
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
          labelText="Search marketplace"
          placeholder="Search textbooks, electronics, lab equipment..."
          size="md"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
        />
      </div>

      <nav className="market-header-actions" aria-label="Marketplace actions">
        <NavLink
          to="/my-listings"
          className={({ isActive }) =>
            `market-header-action my-listings-action${isActive ? ' is-active' : ''}`
          }
        >
          <DescriptionOutlinedIcon />
          <span>My Listings</span>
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
          aria-label={userName ? `Signed in as ${userName}` : 'Sign in'}
          title={userName ?? 'Sign in'}
          onClick={() => navigate(userName ? '/profile' : '/login')}
        >
          <PersonOutlineOutlinedIcon />
          <span className="market-profile-name">{userName ?? 'Sign in'}</span>
        </button>
      </nav>
    </header>
  )
}