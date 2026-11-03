
import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import ProductDetailsPanel from '../components/ProductDetailsPanel'
import ProductImageGallery from '../components/ProductImageGallery'
import type { MyListing } from '../components/MyListingCard'
import { useCurrentUser } from '../hooks/useCurrentUserName'
import { listingKeys } from '../api/listingKeys'
import { queryKeys } from '../../../lib/queryKeys'
import { getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'
import type { ListingDetail } from '../types/listingDetail'
import { apiFetch } from '../../../lib/api'
import Seo from '../../../components/common/Seo'
import Skeleton from '../../../components/common/Skeleton'
import MyListingDetailSkeleton from '../components/MyListingDetailSkeleton'
import './ProductDetailPage.css'
import './MyListingDetailPage.css'

type ListingCategory = {
  id: string
  name: string
}

type ListingEditDraft = {
  title: string
  description: string
  price: string
  listing_type: ListingDetail['listing_type']
  item_condition: ListingDetail['item_condition']
  category_id: string
}

export default function MyListingDetailPage() {
  const { listingId } = useParams<{ listingId: string }>()
  const navigate = useNavigate()
  const { userName, isLoading: userLoading } = useCurrentUser()
  const queryClient = useQueryClient()

  const [actionError, setActionError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editDraft, setEditDraft] = useState<ListingEditDraft | null>(null)
  const [pendingAction, setPendingAction] = useState<'sold' | 'delete' | null>(null)

  const {
    data: listing,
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

      if (response.status === 401) {
        throw new Error('Please sign in to manage your listings.')
      }

      if (response.status === 404) {
        throw new Error('This listing could not be found.')
      }

      if (!response.ok) {
        throw new Error(`Unable to load listing (${response.status}).`)
      }

      const data: ListingDetail = await response.json()
      data.images.sort((a, b) => a.sort_order - b.sort_order)
      return data
    },
  })
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Unable to load your listing.'
        : !listingId
          ? 'Listing ID is missing.'
          : ''

  const {
    data: categories = [],
    isLoading: categoriesLoading,
    error: categoriesQueryError,
  } = useQuery<ListingCategory[]>({
    queryKey: queryKeys.reference.categories,
    staleTime: 5 * 60 * 1000,
    enabled: isEditing,
    queryFn: async ({ signal }) => {
      const response = await apiFetch('/categories/', {
        credentials: 'include',
        signal,
      })

      if (!response.ok) {
        throw new Error(`Unable to load categories (${response.status}).`)
      }

      return response.json() as Promise<ListingCategory[]>
    },
  })
  const categoriesError =
    categoriesQueryError instanceof Error
      ? categoriesQueryError.message
      : categoriesQueryError
        ? 'Unable to load categories.'
        : ''

  function startEditing() {
    if (!listing) return

    setEditDraft({
      title: listing.title,
      description: listing.description ?? '',
      price: String(listing.price),
      listing_type: listing.listing_type,
      item_condition: listing.item_condition,
      category_id: listing.category_id ?? '',
    })
    setActionError('')
    setIsEditing(true)
  }

  function cancelEditing() {
    setIsEditing(false)
    setEditDraft(null)
    setActionError('')
  }

  async function updateListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!listing || !editDraft || isSubmitting) return

    setIsSubmitting(true)
    setActionError('')
    const sessionGeneration = getSessionGeneration()

    try {
      const response = await apiFetch(`/listings/${listing.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editDraft.title,
          description: editDraft.description || null,
          price: editDraft.listing_type === 'free' ? '0' : editDraft.price,
          listing_type: editDraft.listing_type,
          item_condition: editDraft.item_condition,
          category_id: editDraft.category_id || null,
        }),
      })

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(
          typeof result?.detail === 'string'
            ? result.detail
            : `Unable to update listing (${response.status}).`,
        )
      }

      const updatedListing: ListingDetail = await response.json()
      if (!isCurrentSession(sessionGeneration)) return
      updatedListing.images.sort((a, b) => a.sort_order - b.sort_order)
      queryClient.setQueryData(
        listingKeys.detail(updatedListing.id),
        updatedListing,
      )
      setIsEditing(false)
      setEditDraft(null)
      await queryClient.invalidateQueries({ queryKey: listingKeys.all })
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update listing.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function markAsSold() {
    if (!listing || isSubmitting) return

    setIsSubmitting(true)
    setActionError('')
    const sessionGeneration = getSessionGeneration()

    try {
      const response = await apiFetch(
        `/listings/${listing.id}/mark-sold`,
        {
          method: 'POST',
          credentials: 'include',
        },
      )

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(
          typeof result?.detail === 'string'
            ? result.detail
            : `Unable to mark listing as sold (${response.status}).`,
        )
      }

      if (!isCurrentSession(sessionGeneration)) return
      navigate('/my-listings', { replace: true })
      await queryClient.invalidateQueries({ queryKey: listingKeys.all })
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update listing.',
      )
    } finally {
      setIsSubmitting(false)
      setPendingAction(null)
    }
  }

  async function deleteListing() {
    if (!listing || isSubmitting) return

    setIsSubmitting(true)
    setActionError('')
    const sessionGeneration = getSessionGeneration()

    try {
      const response = await apiFetch(`/listings/${listing.id}`, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(
          typeof result?.detail === 'string'
            ? result.detail
            : `Unable to delete listing (${response.status}).`,
        )
      }

      if (!isCurrentSession(sessionGeneration)) return
      queryClient.setQueryData<MyListing[]>(listingKeys.mine(), (current) =>
        current?.filter((item) => item.id !== listing.id),
      )
      await queryClient.invalidateQueries({
        queryKey: listingKeys.all,
        refetchType: 'none',
      })
      navigate('/my-listings', { replace: true })
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to delete listing.',
      )
    } finally {
      setIsSubmitting(false)
      setPendingAction(null)
    }
  }

  function confirmPendingAction() {
    if (pendingAction === 'delete') void deleteListing()
    if (pendingAction === 'sold') void markAsSold()
  }

  if (loading) {
    return (
      <>
        <Seo title="Loading Listing..." noIndex />
        <MyListingDetailSkeleton />
      </>
    )
  }

  if (error || !listing) {
    return (
      <main className="product-detail-state">
        <Seo title="Listing Not Found" noIndex />
        <p role="alert">{error || 'Listing not found.'}</p>
        <button type="button" onClick={() => navigate('/my-listings')}>
          Back to My Listings
        </button>
      </main>
    )
  }

  const price = Number(listing.price)
  const isFlagged = listing.status.toLowerCase() === 'flagged'
  const contactAdminHref = `mailto:admin@educycle.tech?subject=${encodeURIComponent(`Flagged listing: ${listing.title}`)}&body=${encodeURIComponent(`Hello EduCycle Admin,\n\nI am contacting you about my flagged listing.\n\nListing: ${listing.title}\nListing ID: ${listing.id}\n\n`)}`

  return (
    <main className="product-detail-page my-listing-detail-page">
      <Seo title={`Manage ${listing.title}`} noIndex />
      <header className="product-detail-header">
        <button
          type="button"
          className="product-detail-back"
          onClick={() => navigate('/my-listings')}
        >
          <ArrowBackIcon fontSize="small" />
          My Listings
        </button>

        <span className="product-detail-brand">EDUCYCLE</span>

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
      </header>

      <div className="product-detail-grid">
        <ProductImageGallery
          key={listing.id}
          title={listing.title}
          images={listing.images}
        />
        {isEditing && editDraft ? (
          <form className="listing-edit-form" onSubmit={updateListing}>
            <p className="product-detail-eyebrow">EDIT LISTING</p>
            <h1>Update your item details</h1>

            {actionError && (
              <p className="listing-management-error" role="alert">
                {actionError}
              </p>
            )}
            {categoriesError && (
              <p className="listing-management-error" role="alert">
                {categoriesError}
              </p>
            )}

            <label htmlFor="edit-listing-title">Title</label>
            <input
              id="edit-listing-title"
              value={editDraft.title}
              onChange={(event) =>
                setEditDraft({ ...editDraft, title: event.target.value })
              }
              minLength={3}
              maxLength={200}
              required
            />

            <label htmlFor="edit-listing-description">Description</label>
            <textarea
              id="edit-listing-description"
              value={editDraft.description}
              onChange={(event) =>
                setEditDraft({ ...editDraft, description: event.target.value })
              }
              maxLength={5000}
              rows={6}
            />

            <label htmlFor="edit-listing-category">Category</label>
            <select
              id="edit-listing-category"
              value={editDraft.category_id}
              onChange={(event) =>
                setEditDraft({ ...editDraft, category_id: event.target.value })
              }
              disabled={categoriesLoading || Boolean(categoriesError)}
            >
              {categoriesLoading && <option value="">Loading categories...</option>}
              <option value="">No category</option>
              {listing.category_id &&
                !categories.some((category) => category.id === listing.category_id) && (
                  <option value={listing.category_id}>
                    {listing.category_name ?? 'Current category'}
                  </option>
                )}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <div className="listing-edit-fields-row">
              <div>
                <label htmlFor="edit-listing-price">Price (₹)</label>
                <input
                  id="edit-listing-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={editDraft.listing_type === 'free' ? '0' : editDraft.price}
                  onChange={(event) =>
                    setEditDraft({ ...editDraft, price: event.target.value })
                  }
                  disabled={editDraft.listing_type === 'free'}
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-listing-type">Listing type</label>
                <select
                  id="edit-listing-type"
                  value={editDraft.listing_type}
                  onChange={(event) => {
                    const listingType = event.target.value as ListingDetail['listing_type']
                    setEditDraft({
                      ...editDraft,
                      listing_type: listingType,
                      price: listingType === 'free' ? '0' : editDraft.price,
                    })
                  }}
                >
                  <option value="sale">For sale</option>
                  <option value="free">Free</option>
                </select>
              </div>
            </div>

            <label htmlFor="edit-listing-condition">Condition</label>
            <select
              id="edit-listing-condition"
              value={editDraft.item_condition}
              onChange={(event) =>
                setEditDraft({
                  ...editDraft,
                  item_condition: event.target.value as ListingDetail['item_condition'],
                })
              }
            >
              <option value="new">New</option>
              <option value="like_new">Like new</option>
              <option value="good">Good condition</option>
              <option value="fair">Fair condition</option>
            </select>

            <div className="listing-edit-form-actions">
              <button type="submit" disabled={isSubmitting || categoriesLoading}>
                {isSubmitting ? 'Saving...' : 'Save changes'}
              </button>
              <button type="button" onClick={cancelEditing} disabled={isSubmitting}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <ProductDetailsPanel listing={listing} />
        )}
      </div>

      <section className="listing-management">
        <div className="listing-management-heading">
          <div>
            <p className="listing-management-eyebrow">SELLER CONTROLS</p>
            <h2>Manage your listing</h2>
            <p>Update your item or change its availability.</p>
          </div>

          <span className={`listing-status status-${listing.status}`}>
            {listing.status.replace('_', ' ')}
          </span>
        </div>

        {actionError && !isEditing && (
          <p className="listing-management-error" role="alert">
            {actionError}
          </p>
        )}

        <div className="listing-management-actions">
          {isFlagged && (
            <a className="listing-contact-admin" href={contactAdminHref}>
              Contact admin
            </a>
          )}

          {!isEditing && (
            <button
              type="button"
              className="listing-edit-button"
              disabled={isSubmitting}
              onClick={startEditing}
            >
              Edit listing
            </button>
          )}

          {listing.status === 'active' && (
            <button
              type="button"
              className="listing-sold-button"
              disabled={isSubmitting}
              onClick={() => setPendingAction('sold')}
            >
              {isSubmitting ? 'Please wait...' : 'Mark as sold'}
            </button>
          )}

          <button
            type="button"
            className="listing-delete-button"
            disabled={isSubmitting}
            onClick={() => setPendingAction('delete')}
          >
            Delete listing
          </button>
        </div>

        <div className="listing-management-summary">
          <span>{listing.title}</span>
          <strong>
            {price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}
          </strong>
        </div>

        {pendingAction && (
          <div
            className="listing-confirm-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSubmitting) {
                setPendingAction(null)
              }
            }}
          >
            <section
              className="listing-confirm-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="listing-confirm-title"
              aria-describedby="listing-confirm-message"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <h2 id="listing-confirm-title">
                {pendingAction === 'delete' ? 'Delete this listing?' : 'Mark as sold?'}
              </h2>
              <p id="listing-confirm-message">
                {pendingAction === 'delete'
                  ? 'This listing will be permanently removed. This action cannot be undone.'
                  : 'This listing will no longer appear among active marketplace listings.'}
              </p>
              <div className="listing-confirm-actions">
                <button
                  type="button"
                  className="listing-confirm-cancel"
                  onClick={() => setPendingAction(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="listing-confirm-submit"
                  onClick={confirmPendingAction}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Please wait...'
                    : pendingAction === 'delete'
                      ? 'Delete listing'
                      : 'Mark as sold'}
                </button>
              </div>
            </section>
          </div>
        )}
      </section>
    </main>
  )
}
