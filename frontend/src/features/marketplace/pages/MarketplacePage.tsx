
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import MarketplaceContent, {
  type Listing,
} from '../components/MarketplaceContent'
import MarketplaceHeader from '../components/MarketplaceHeader'
import MarketplaceSidebar from '../components/MarketplaceSidebar'
import CreateListingPage from './CreateListingPage'
import ListingPage from './ListingPage'
import UserPage from '../../auth/pages/UserPage'
import Seo from '../../../components/common/Seo'
import { listingKeys } from '../api/listingKeys'
import { apiFetch } from '../../../lib/api'
import './MarketplacePage.css'

type ApiListingImage = {
  id: string
  image_url: string
  sort_order: number
  created_at: string
}

type ApiListing = {
  id: string
  seller_id: string
  seller_name: string
  college_id: string
  college_name: string
  category_id: string | null
  category_name: string | null
  title: string
  description: string | null
  price: number | string
  listing_type: 'sale' | 'free'
  item_condition: 'new' | 'like_new' | 'good' | 'fair'
  status: 'draft' | 'active' | 'reserved' | 'sold' | 'removed'
  created_at: string
  updated_at: string
  sold_at: string | null
  images: ApiListingImage[]
}

function formatCondition(
  condition: ApiListing['item_condition']
): string {
  const labels: Record<ApiListing['item_condition'], string> = {
    new: 'New',
    like_new: 'Like new',
    good: 'Good condition',
    fair: 'Fair condition',
  }

  return labels[condition]
}

function mapApiListing(item: ApiListing): Listing {
  const firstImage = [...item.images].sort(
    (a, b) => a.sort_order - b.sort_order
  )[0]

  return {
    id: item.id,
    title: item.title,
    category: item.category_name ?? 'Other',
    price: Number(item.price),
    condition: formatCondition(item.item_condition),
    location: item.college_name,
    image: firstImage?.image_url ?? '',
  }
}

const marketplacePage = { limit: 100, offset: 0 }

async function fetchMarketplaceListings(
  signal: AbortSignal,
  params: typeof marketplacePage,
): Promise<Listing[]> {
  const response = await apiFetch(`/listings/?limit=${params.limit}&offset=${params.offset}`, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  if (response.status === 401) {
    throw new Error('Please sign in to view marketplace listings.')
  }

  if (!response.ok) {
    throw new Error(`Failed to load listings (${response.status}).`)
  }

  const data: ApiListing[] = await response.json()
  return data.map(mapApiListing)
}

/* const listings: Listing[] = [
  {
    id: 1,
    title: 'Calculus Textbook (Early Transcendentals)',
    category: 'Textbooks',
    price: 300,
    condition: 'Good condition',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 2,
    title: 'Laptop for Programming',
    category: 'Electronics',
    price: 25000,
    condition: 'Like new',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 3,
    title: 'Scientific Calculator',
    category: 'Electronics',
    price: 800,
    condition: 'Good condition',
    location: 'Nearby campus',
    image: 'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 4,
    title: 'Compound Microscope',
    category: 'Lab equipment',
    price: 3500,
    condition: 'Like new',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1518152006812-edab29b069ac?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 5,
    title: 'Notebook and Stationery Set',
    category: 'Stationery',
    price: 150,
    condition: 'New',
    location: 'Nearby campus',
    image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 6,
    title: 'Student Software Tools',
    category: 'Software tools',
    price: 0,
    condition: 'Digital item',
    location: 'Online',
    image: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 7,
    title: 'Programming Books Pack',
    category: 'Textbooks',
    price: 500,
    condition: 'Good condition',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 8,
    title: 'Arduino Starter Kit',
    category: 'Lab equipment',
    price: 1200,
    condition: 'Like new',
    location: 'Nearby campus',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 9,
    title: 'Drawing Instruments Set',
    category: 'Stationery',
    price: 200,
    condition: 'Like new',
    location: 'Nearby campus',
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 10,
    title: 'Computer Science Reference Books',
    category: 'Textbooks',
    price: 450,
    condition: 'Good condition',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 11,
    title: 'Laboratory Glassware Set',
    category: 'Lab equipment',
    price: 0,
    condition: 'Good condition',
    location: 'Nearby campus',
    image: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 12,
    title: 'Campus Notebook Pack',
    category: 'Stationery',
    price: 250,
    condition: 'New',
    location: 'JNTU Anantapur',
    image: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=700&q=80',
  },
] */

export default function MarketplacePage() {
  const location = useLocation()
  const showingMyListings = location.pathname === '/my-listings'
  const showingCreateListing = location.pathname === '/marketplace/create'
  const showingProfile = location.pathname === '/profile'
  const showingEmbeddedPage = showingMyListings || showingCreateListing || showingProfile
  const {
    data: listings = [],
    isLoading: loadingListings,
    error: listingsQueryError,
    refetch: refetchListings,
  } = useQuery({
    queryKey: listingKeys.marketplace(marketplacePage),
    queryFn: ({ signal }) => fetchMarketplaceListings(signal, marketplacePage),
    enabled: !showingEmbeddedPage,
  })
  const listingsError =
    listingsQueryError instanceof Error
      ? listingsQueryError.message
      : listingsQueryError
        ? 'Unable to connect to the marketplace.'
        : ''
  const [search, setSearch] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [priceFilters, setPriceFilters] = useState<string[]>([])
  const [selectedConditions, setSelectedConditions] = useState<string[]>([])
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState('newest')
  const [favorites, setFavorites] = useState<string[]>([])
  const [locationFilter, setLocationFilter] = useState('All locations')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const filteredListings = useMemo(() => {
    const result = listings.filter((item) => {
      const matchesSearch =
        `${item.title} ${item.category} ${item.location}`
          .toLowerCase()
          .includes(search.toLowerCase().trim())

      const matchesCategory =
        selectedCategories.length === 0 ||
        selectedCategories.includes(item.category)

      const matchesPrice =
        (priceFilters.length === 0 ||
          (priceFilters.includes('Free') && item.price === 0) ||
          (priceFilters.includes('Paid') && item.price > 0)) &&
        (minPrice === '' || item.price >= Number(minPrice)) &&
        (maxPrice === '' || item.price <= Number(maxPrice))

      const matchesCondition =
        selectedConditions.length === 0 ||
        selectedConditions.includes(item.condition)

      const matchesLocation =
        locationFilter === 'All locations' ||
        item.location === locationFilter

      return (
        matchesSearch &&
        matchesCategory &&
        matchesPrice &&
        matchesCondition &&
        matchesLocation
      )
    })

    if (sort === 'low') result.sort((a, b) => a.price - b.price)
    if (sort === 'high') result.sort((a, b) => b.price - a.price)

    return result
  }, [
    search,
    selectedCategories,
    priceFilters,
    selectedConditions,
    minPrice,
    maxPrice,
    sort,
    locationFilter,
    listings,
  ])

  function toggleFavorite(id: string) {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((favoriteId) => favoriteId !== id)
        : [...previous, id],
    )
  }

  function clearFilters() {
    setSelectedCategories([])
    setPriceFilters([])
    setSelectedConditions([])
    setMinPrice('')
    setMaxPrice('')
    setLocationFilter('All locations')
    setSearch('')
    setSort('newest')
  }

  return (
    <div className="marketplace-page">
      {showingMyListings ? (
        <Seo
          title="My Listings"
          noIndex
        />
      ) : showingProfile ? (
        <Seo title="My Profile" noIndex />
      ) : showingCreateListing ? (
        <Seo
          title="Create New Listing"
          noIndex
        />
      ) : (
        <Seo
          title="Campus Marketplace - Buy & Sell Student Essentials"
          description="Browse campus listings for used textbooks, laptops, electronics, lab coats, and study equipment. Trade directly with verified college students."
          canonical="/marketplace"
          keywords="campus marketplace, buy college books, student electronics, used lab gear, college student sales"
        />
      )}
      <MarketplaceHeader
        search={search}
        onSearchChange={setSearch}
      />

      <div className={`marketplace-layout ${showingEmbeddedPage ? 'is-embedded-layout' : ''}`}>
        {!showingEmbeddedPage && (
          <MarketplaceSidebar
            mobileOpen={mobileFiltersOpen}
            selectedCategories={selectedCategories}
            priceFilters={priceFilters}
            selectedConditions={selectedConditions}
            minPrice={minPrice}
            maxPrice={maxPrice}
            locationFilter={locationFilter}
            onSelectedCategoriesChange={setSelectedCategories}
            onPriceFiltersChange={setPriceFilters}
            onSelectedConditionsChange={setSelectedConditions}
            onMinPriceChange={setMinPrice}
            onMaxPriceChange={setMaxPrice}
            onLocationFilterChange={setLocationFilter}
            onClearFilters={clearFilters}
            onClose={() => setMobileFiltersOpen(false)}
          />
        )}

        {showingMyListings ? (
          <ListingPage embedded />
        ) : showingProfile ? (
          <UserPage embedded />
        ) : showingCreateListing ? (
          <CreateListingPage embedded />
        ) : (
          <MarketplaceContent
            listings={filteredListings}
            loading={loadingListings}
            error={listingsError}
            onRetry={() => void refetchListings()}
            sort={sort}
            favorites={favorites}
            mobileFiltersOpen={mobileFiltersOpen}
            activeFilterCount={
              selectedCategories.length +
              priceFilters.length +
              selectedConditions.length +
              Number(minPrice !== '') +
              Number(maxPrice !== '') +
              Number(locationFilter !== 'All locations')
            }
            onSortChange={setSort}
            onToggleFavorite={toggleFavorite}
            onToggleMobileFilters={() =>
              setMobileFiltersOpen((open) => !open)
            }
            onClearFilters={clearFilters}
          />
        )}
      </div>
    </div>
  )
}
