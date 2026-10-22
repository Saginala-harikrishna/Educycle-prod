import { Link } from 'react-router-dom'
import DeleteIcon from '@mui/icons-material/Delete'
import type { CartItem as CartItemType } from '../types/cart'

type CartItemProps = {
  item: CartItemType
  removing: boolean
  onRemove: (itemId: string) => void
}

export default function CartItem({ item, removing, onRemove }: CartItemProps) {
  const { listing } = item
  const image = [...listing.images].sort(
    (first, second) => first.sort_order - second.sort_order,
  )[0]
  const price = Number(listing.price)

  return (
    <article className={`cart-item${item.is_available ? '' : ' is-unavailable'}`}>
      <div className="cart-item-image">
        {image ? (
          <img
            src={image.image_url}
            alt={listing.title}
            loading="lazy"
            decoding="async"
          />
        ) : <span>No image</span>}
      </div>

      <div className="cart-item-content">
        <p className="cart-item-category">{listing.category_name ?? 'Other'}</p>
        <h2>
          {item.is_available ? (
            <Link to={`/marketplace/${listing.id}`}>{listing.title}</Link>
          ) : listing.title}
        </h2>
        <p className="cart-item-location">{listing.college_name}</p>
        <span className={`cart-item-availability${item.is_available ? ' available' : ''}`}>
          {item.is_available ? 'Available' : 'Unavailable'}
        </span>
      </div>

      <div className="cart-item-actions">
        <strong>{listing.listing_type === 'free' || price === 0
          ? 'Free'
          : `₹${price.toLocaleString('en-IN')}`}</strong>
        <button
          type="button"
          className="cart-remove-button"
          aria-label={`Remove ${listing.title} from cart`}
          disabled={removing}
          onClick={() => onRemove(item.id)}
        >
          <DeleteIcon fontSize="small" />
          <span>{removing ? 'Removing' : 'Remove'}</span>
        </button>
      </div>
    </article>
  )
}