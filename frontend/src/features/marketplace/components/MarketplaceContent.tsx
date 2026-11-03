import SearchIcon from '@mui/icons-material/Search'
import TuneIcon from '@mui/icons-material/Tune'
import MarketplaceListingCard from './MarketplaceListingCard'
import MarketplaceListingCardSkeleton from './MarketplaceListingCardSkeleton'

export type Listing = {
  id: string
  title: string
  category: string
  price: number
  condition: string
  location: string
  image: string
}

type MarketplaceContentProps = {
  listings: Listing[]
  loading: boolean
  error: string
  onRetry: () => void
  sort: string
  favorites: string[]
  mobileFiltersOpen: boolean
  activeFilterCount: number
  onSortChange: (value: string) => void
  onToggleMobileFilters: () => void
  onToggleFavorite: (id: string) => void
  onClearFilters: () => void
}

export default function MarketplaceContent({
  listings,
  loading,
  error,
  onRetry,
  sort,
  favorites,
  mobileFiltersOpen,
  activeFilterCount,
  onSortChange,
  onToggleMobileFilters,
  onToggleFavorite,
  onClearFilters,
}: MarketplaceContentProps) {
  return (
    <main className="market-results">
      <div className="market-results-top">
        <div>
          <h1>All Items</h1>
          <p>Find useful academic essentials in one place.</p>
        </div>

        <div className="market-results-controls">
          <span>{loading ? '' : `${listings.length} items`}</span>
          <button
            type="button"
            className="market-mobile-filter-toggle"
            aria-expanded={mobileFiltersOpen}
            aria-controls="marketplace-filter-panel"
            onClick={onToggleMobileFilters}
          >
            <TuneIcon fontSize="small" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
            aria-label="Sort listings"
          >
            <option value="newest">Newest first</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>
      </div>

      <div className="market-product-grid">
        {loading && (
          Array.from({ length: 12 }).map((_, index) => (
            <MarketplaceListingCardSkeleton key={index} />
          ))
        )}

        {error && (
          <div className="market-empty-state" role="alert">
            <h2>Could not load listings</h2>
            <p>{error}</p>
            <button type="button" onClick={onRetry}>Try again</button>
          </div>
        )}

        {listings.map((item, index) => {
          const isFavorite = favorites.includes(item.id)

          return (
            <MarketplaceListingCard
              key={item.id}
              listing={item}
              isFavorite={isFavorite}
              isPriority={index === 0}
              onToggleFavorite={onToggleFavorite}
            />
          )
        })}

        {!loading && !error && listings.length === 0 && (
          <div className="market-empty-state">
            <SearchIcon />
            <h2>No items found</h2>
            <p>Try changing your search or clearing some filters.</p>
            <button type="button" onClick={onClearFilters}>Clear filters</button>
          </div>
        )}
      </div>
    </main>
  )
}