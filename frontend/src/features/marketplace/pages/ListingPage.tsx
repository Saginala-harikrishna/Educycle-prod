
import { useEffect, useState } from 'react'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Link } from 'react-router-dom'
import MyListingCard, { type MyListing } from '../components/MyListingCard'
import './ListingPage.css'

type ListingPageProps = {
  embedded?: boolean
}

export default function ListingPage({
  embedded = false,
}: ListingPageProps) {
  const [listings, setListings] = useState<MyListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function fetchMyListings() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          '/api/listings/me?limit=100&offset=0',
          {
            method: 'GET',
            credentials: 'include',
            signal: controller.signal,
          },
        )

        if (response.status === 401) {
          setError('Please sign in to view your listings.')
          return
        }

        if (!response.ok) {
          throw new Error(
            `Unable to load your listings (${response.status}).`,
          )
        }

        const data: MyListing[] = await response.json()
        setListings(data)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong while loading your listings.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void fetchMyListings()

    return () => controller.abort()
  }, [])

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
          <div
            className="my-listings-message"
            role="status"
            aria-live="polite"
          >
            Loading your listings...
          </div>
        ) : error ? (
          <div
            className="my-listings-message my-listings-error"
            role="alert"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={() => window.location.reload()}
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
