import { Search } from '@carbon/react'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import { Link, useNavigate } from 'react-router-dom'

type MarketplaceHeaderProps = {
  search: string
  favoriteCount: number
  onSearchChange: (value: string) => void
}

export default function MarketplaceHeader({
  search,
  favoriteCount,
  onSearchChange,
}: MarketplaceHeaderProps) {
  const navigate = useNavigate()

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
        <button
          type="button"
          className="market-header-action my-listings-action"
          onClick={() => navigate('/my-listings')}
        >
          <DescriptionOutlinedIcon />
          <span>My Listings</span>
        </button>

        <button
          type="button"
          className="market-header-action"
          aria-label="Shopping cart"
          onClick={() => navigate('/cart')}
        >
          <span className="market-cart-icon">
            <ShoppingCartOutlinedIcon />
            {favoriteCount > 0 && (
              <span className="market-cart-badge">{favoriteCount}</span>
            )}
          </span>
          <span className="cart-label">Cart</span>
        </button>

        <button
          type="button"
          className="market-profile-button"
          aria-label="My profile"
          title="My profile"
          onClick={() => navigate('/profile')}
        >
          <PersonOutlineOutlinedIcon />
        </button>
      </nav>
    </header>
  )
}