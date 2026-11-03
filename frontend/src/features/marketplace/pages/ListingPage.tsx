
import { useQuery } from '@tanstack/react-query'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Link } from 'react-router-dom'
import MyListingCard, { type MyListing } from '../components/MyListingCard'
import MyListingCardSkeleton from '../components/MyListingCardSkeleton'
import { listingKeys } from '../api/listingKeys'
import type { PaginationParams } from '../../../lib/queryKeys'
import { apiFetch } from '../../../lib/api'
import './ListingPage.css'

type ListingPageProps = {
  embedded?: boolean
}

const listingPage = { limit: 100, offset: 0 } satisfies PaginationParams

export default function ListingPage({
  embedded = false,
}: ListingPageProps) {
  const {
    data: listings = [],
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery<MyListing[]>({
    queryKey: listingKeys.mine(listingPage),
    queryFn: async ({ signal }) => {
      const response = await apiFetch(
        `/listings/me?limit=${listingPage.limit}&offset=${listingPage.offset}`,
        {
          method: 'GET',
          credentials: 'include',
          signal,
        },
      )

      if (response.status === 401) {
        throw new Error('Please sign in to view your listings.')
      }

      if (!response.ok) {
        throw new Error(
          `Unable to load your listings (${response.status}).`,
        )
      }

      return response.json() as Promise<MyListing[]>
    },
  })
  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Something went wrong while loading your listings.'
        : ''

  return (
    <main
      className={`my-listings-page${embedded ? ' is-embedded' : ''}`}
    >
      <header className="my-listings-header">
        <div>
          <h1>My Listings</h1>

          <p className="my-listings-subtitle">
            Manage the items you've shared with your campus community.
          </p>
        </div>

        <div className="my-listings-header-actions">
          <Link
            to="/marketplace"
            className="my-listings-back-link"
          >
            <ArrowBackIcon aria-hidden="true" />
            Back to Marketplace
          </Link>

          <Link
            to="/marketplace/create"
            className="my-listings-create-link"
          >
            <span aria-hidden="true">+</span>
            List New Item
          </Link>
        </div>
      </header>

      <section className="my-listings-content">
        {loading ? (
          <div className="my-listings-grid" aria-busy="true" aria-label="Loading your listings">
            {Array.from({ length: 6 }).map((_, index) => (
              <MyListingCardSkeleton key={index} />
            ))}
          </div>
        ) : error ? (
          <div
            className="my-listings-message my-listings-error"
            role="alert"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={() => void refetch()}
            >
              Try again
            </button>
          </div>
        ) : listings.length === 0 ? (
          <div className="my-listings-empty">
            <h2>You haven't listed anything yet</h2>

            <p>
              Your uploaded books, electronics, and other items will
              appear here.
            </p>

            <Link to="/marketplace/create">
              Create your first listing
            </Link>
          </div>
        ) : (
          <>
            <div className="my-listings-summary">
              <h2>Your items</h2>

              <span>
                {listings.length}{' '}
                {listings.length === 1 ? 'listing' : 'listings'}
              </span>
            </div>

            <div className="my-listings-grid">
              {listings.map((listing) => (
                <MyListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  )
}
