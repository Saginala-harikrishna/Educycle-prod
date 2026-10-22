
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder'
import FavoriteIcon from '@mui/icons-material/Favorite'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import { useNavigate } from 'react-router-dom'
import type { Listing } from './MarketplaceContent'

type MarketplaceListingCardProps = {
  listing: Listing
  isFavorite: boolean
  onToggleFavorite: (id: string) => void
}

export default function MarketplaceListingCard({
  listing,
  isFavorite,
  onToggleFavorite,
}: MarketplaceListingCardProps) {
  const navigate = useNavigate()

  function openListing() {
    navigate(`/marketplace/${listing.id}`)
  }

  return (
    <article className="market-product-card">
      <div
        className="market-product-image"
        role="link"
        tabIndex={0}
        onClick={openListing}
        onKeyDown={(event) => {
          if (event.key === 'Enter') openListing()
        }}
        aria-label={`View ${listing.title}`}
      >
        {listing.image && (
          <img
            src={listing.image}
            alt={listing.title}
            loading="lazy"
            decoding="async"
          />
        )}

        <button
          type="button"
          className="market-favorite-button"
          aria-label={isFavorite ? 'Remove favourite' : 'Add favourite'}
          onClick={(event) => {
            event.stopPropagation()
            onToggleFavorite(listing.id)
          }}
        >
          {isFavorite ? (
            <FavoriteIcon color="error" />
          ) : (
            <FavoriteBorderIcon />
          )}
        </button>
      </div>

      <div
        className="market-product-info"
        role="link"
        tabIndex={0}
        onClick={openListing}
        onKeyDown={(event) => {
          if (event.key === 'Enter') openListing()
        }}
      >
        <p className="market-product-category">
          {listing.category}
        </p>

        <h2>{listing.title}</h2>

        <p className="market-product-price">
          {listing.price === 0
            ? 'Free'
            : `₹${listing.price.toLocaleString('en-IN')}`}
        </p>

        <p className="market-product-condition">
          {listing.condition}
        </p>

        <p className="market-product-location">
          <LocationOnOutlinedIcon />
          {listing.location}
        </p>
      </div>
    </article>
  )
}
