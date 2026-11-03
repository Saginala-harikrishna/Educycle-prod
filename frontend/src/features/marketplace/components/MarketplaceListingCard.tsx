
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder'
import FavoriteIcon from '@mui/icons-material/Favorite'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import { useNavigate } from 'react-router-dom'
import {
  imageLoadingAttributes,
  responsiveCloudinarySources,
} from '../../../lib/cloudinaryImages'
import type { Listing } from './MarketplaceContent'

type MarketplaceListingCardProps = {
  listing: Listing
  isFavorite: boolean
  isPriority?: boolean
  onToggleFavorite: (id: string) => void
}

export default function MarketplaceListingCard({
  listing,
  isFavorite,
  isPriority = false,
  onToggleFavorite,
}: MarketplaceListingCardProps) {
  const navigate = useNavigate()
  const imageSources = responsiveCloudinarySources(listing.image, [400, 800])
  const imageLoading = imageLoadingAttributes(isPriority)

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
            {...imageSources}
            sizes="(max-width: 380px) calc(100vw - 20px), (max-width: 580px) calc((100vw - 34px) / 2), (max-width: 850px) calc((100vw - 253px) / 2), (max-width: 1250px) calc((100vw - 322px) / 3), (max-width: 1800px) calc((100vw - 402px) / 4), 350px"
            alt={listing.title}
            width={800}
            height={533}
            {...imageLoading}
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
