import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined'
import SellIcon from '@mui/icons-material/Sell';
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ProductDetailsPanel from '../components/ProductDetailsPanel'
import ProductImageGallery from '../components/ProductImageGallery'
import ProductDetailSkeleton from '../components/ProductDetailSkeleton'
import { useCurrentUser } from '../hooks/useCurrentUserName'
import useCart from '../../cart/hooks/useCart'
import { listingKeys } from '../api/listingKeys'
import { conditionLabels, type ListingDetail } from '../types/listingDetail'
import { apiFetch } from '../../../lib/api'
import Seo from '../../../components/common/Seo'
import Skeleton from '../../../components/common/Skeleton'
import './ProductDetailPage.css'

export default function ProductDetailPage() {
  const { listingId } = useParams<{ listingId: string }>()
  const navigate = useNavigate()
  const { userName, isLoading: userLoading } = useCurrentUser()
  const { cart, count: cartCount, addItem } = useCart()
  const [cartFeedback, setCartFeedback] = useState('')
  const [cartError, setCartError] = useState('')
  const [addingToCart, setAddingToCart] = useState(false)
  const [cartBumped, setCartBumped] = useState(false)

  useEffect(() => {
    if (!cartFeedback) return

    const timer = setTimeout(() => setCartFeedback(''), 2000)
    return () => clearTimeout(timer)
  }, [cartFeedback])

  const prevCountRef = useRef(cartCount)
  useEffect(() => {
    if (cartCount > prevCountRef.current) {
      setCartBumped(true)
      const timer = setTimeout(() => setCartBumped(false), 500)
      return () => clearTimeout(timer)
    }
    prevCountRef.current = cartCount
  }, [cartCount])

  const {
    data: fetchedListing,
    isLoading: loading,
    error: queryError,
  } = useQuery<ListingDetail>({
    queryKey: listingKeys.detail(listingId ?? ''),
    enabled: Boolean(listingId),
    queryFn: async ({ signal }) => {
      if (!listingId) throw new Error('Listing ID is missing.')

      const response = await apiFetch(`/listings/${listingId}`, {
        method: 'GET',
        credentials: 'include',
        signal,
      })

      if (response.status === 404) {
        throw new Error(
          'This listing could not be found or is no longer available.',
        )
      }

      if (!response.ok) {
        throw new Error(`Unable to load listing (${response.status}).`)
      }

      const data: ListingDetail = await response.json()
      data.images.sort((a, b) => a.sort_order - b.sort_order)
      return data
    },
  })
  const listing = fetchedListing?.status === 'active' ? fetchedListing : null
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Unable to load this listing.'
        : fetchedListing && fetchedListing.status !== 'active'
          ? 'This listing is no longer available.'
          : ''

  if (loading) {
    return (
      <>
        <Seo title="Loading Listing..." noIndex />
        <ProductDetailSkeleton />
      </>
    )
  }

  if (error || !listing) {
    return (
      <main className="product-detail-state">
        <Seo title="Listing Not Found" noIndex />
        <p role="alert">
          {error || 'This listing could not be found.'}
        </p>

        <button
          type="button"
          onClick={() => navigate('/marketplace')}
        >
          Back to marketplace
        </button>
      </main>
    )
  }

  const telegramUsername = listing.seller_telegram_username
    ?.trim()
    .replace(/^@/, '')

  const price = Number(listing.price)
  const alreadyInCart = cart?.items.some(
    (item) => item.listing.id === listing.id,
  ) ?? false

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    image: listing.images.map((img) => img.image_url),
    description:
      listing.description ||
      `${listing.title} listed on EduCycle campus marketplace`,
    category: listing.category_name || 'Academic Essentials',
    offers: {
      '@type': 'Offer',
      price: price,
      priceCurrency: 'INR',
      itemCondition:
        listing.item_condition === 'new'
          ? 'https://schema.org/NewCondition'
          : 'https://schema.org/UsedCondition',
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Person',
        name: listing.seller_name,
      },
    },
  }

  async function addListingToCart() {
    if (!listing) return

    setAddingToCart(true)
    setCartError('')
    setCartFeedback('')
    try {
      await addItem(listing.id)
      setCartFeedback('Added to cart')
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to add item to cart.')
    } finally {
      setAddingToCart(false)
    }
  }

  return (
    <main className="product-detail-page">
      <Seo
        title={`${listing.title} - ${price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}`}
        description={`${listing.title} for ${price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`} at ${listing.college_name}. Condition: ${conditionLabels[listing.item_condition]}.${listing.description ? ` ${listing.description.slice(0, 140)}...` : ''}`}
        canonical={`/marketplace/${listing.id}`}
        ogImage={listing.images[0]?.image_url}
        ogType="product"
        keywords={`${listing.title}, ${listing.category_name ?? 'academic essentials'}, ${listing.college_name}, buy used, college marketplace`}
        structuredData={productSchema}
      />
      <header className="product-detail-header">
        <button
          type="button"
          className="product-detail-back"
          onClick={() => navigate('/marketplace')}
        >
          <ArrowBackIcon fontSize="small" />
        </button>
        <span className="product-detail-brand">EDUCYCLE</span>
        <div className="product-detail-header-actions">
          <Link
            to="/cart"
            className={`product-detail-cart-button${cartBumped ? ' is-bumped' : ''}`}
            aria-label={`Shopping cart${cartCount ? `, ${cartCount} items` : ''}`}
            title={cartCount > 0 ? `Shopping cart (${cartCount} items)` : 'Shopping cart'}
          >
            <span className="product-detail-cart-icon-wrap" aria-hidden="true">
              <ShoppingCartOutlinedIcon fontSize="small" />
              {cartCount > 0 && (
                <span className="product-detail-cart-badge">{cartCount}</span>
              )}
            </span>
            <span className="product-detail-cart-label">Cart</span>
          </Link>
          <button
            type="button"
            className="product-detail-account"
            aria-label={userLoading ? 'Loading profile...' : userName ? `Signed in as ${userName}` : 'Sign in'}
            title={userLoading ? 'Loading profile...' : userName ?? 'Sign in'}
            onClick={() => {
              if (!userLoading) navigate(userName ? '/profile' : '/login')
            }}
            disabled={userLoading}
          >
            <span className="product-detail-account-icon" aria-hidden="true">
              <PersonOutlineOutlinedIcon fontSize="small" />
            </span>
            <span className="product-detail-user-name">
              {userLoading ? (
                <Skeleton variant="text" width={60} height={13} style={{ display: 'inline-block' }} />
              ) : (
                userName ?? 'Sign in'
              )}
            </span>
          </button>
        </div>
      </header>

      <div className="product-detail-grid">
        <ProductImageGallery
          key={listing.id}
          title={listing.title}
          images={listing.images}
        />
        <ProductDetailsPanel listing={listing} />
      </div>

      <footer className="product-detail-actionbar">
        <div className="product-action-summary">
          <strong>{listing.title}</strong>
          <span>
            {conditionLabels[listing.item_condition]} · {listing.college_name}
          </span>
        </div>
        <div className="product-action-price">
          <strong>{price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}</strong>
          <span>Listed by {listing.seller_name}</span>
        </div>
        <div className="product-cart-action-wrap">
          <button
            type="button"
            className="product-add-cart-button"
            disabled={addingToCart || alreadyInCart}
            onClick={() => void addListingToCart()}
          >
            <ShoppingCartIcon fontSize="small" />
            <span>{addingToCart ? 'Adding...' : alreadyInCart ? 'In cart' : 'Add to cart'}</span>
          </button>
          {(cartFeedback || cartError) && (
            <span className={cartError ? 'product-cart-error' : 'product-cart-feedback'} role="status">
              {cartError || cartFeedback}
            </span>
          )}
        </div>
        {telegramUsername ? (
          <a
            className="product-contact-button"
            href={`https://t.me/${encodeURIComponent(telegramUsername)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <SellIcon fontSize="small" />
            <span>Contact seller</span>
          </a>
        ) : (
          <span className="product-contact-unavailable">
            Seller contact unavailable
          </span>
        )}
      </footer>
    </main>
  )
}
