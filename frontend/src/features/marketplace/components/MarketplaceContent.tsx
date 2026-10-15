import SearchIcon from '@mui/icons-material/Search'
import MarketplaceListingCard from './MarketplaceListingCard'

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
  sort: string
  favorites: string[]
  onSortChange: (value: string) => void
  onToggleFavorite: (id: string) => void
  onClearFilters: () => void
}

export default function MarketplaceContent({
  listings,
  loading,
  error,
  sort,
  favorites,
  onSortChange,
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
          <span>{listings.length} items</span>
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
          <div className="market-empty-state" role="status">
            <p>Loading listings...</p>
          </div>
        )}

        {error && (
          <div className="market-empty-state" role="alert">
            <h2>Could not load listings</h2>
            <p>{error}</p>
          </div>
        )}

        {listings.map((item) => {
          const isFavorite = favorites.includes(item.id)

          return (
            <MarketplaceListingCard
              key={item.id}
              listing={item}
              isFavorite={isFavorite}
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