import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined'
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined'
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined'

type MarketplaceSidebarProps = {
  mobileOpen: boolean
  selectedCategories: string[]
  priceFilters: string[]
  selectedConditions: string[]
  minPrice: string
  maxPrice: string
  locationFilter: string
  onSelectedCategoriesChange: (values: string[]) => void
  onPriceFiltersChange: (values: string[]) => void
  onSelectedConditionsChange: (values: string[]) => void
  onMinPriceChange: (value: string) => void
  onMaxPriceChange: (value: string) => void
  onLocationFilterChange: (value: string) => void
  onClearFilters: () => void
  onClose?: () => void
}

const categories = [
  { name: 'Textbooks', Icon: MenuBookOutlinedIcon },
  { name: 'Electronics', Icon: DevicesOutlinedIcon },
  { name: 'Lab equipment', Icon: BiotechOutlinedIcon },
  { name: 'Stationery', Icon: EditNoteOutlinedIcon },
  { name: 'Software tools', Icon: TerminalOutlinedIcon },
]

const conditions = ['New', 'Like new', 'Good condition', 'Fair condition']

function toggleValue(
  value: string,
  selected: string[],
  update: (values: string[]) => void,
) {
  update(
    selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value],
  )
}

export default function MarketplaceSidebar({
  mobileOpen,
  selectedCategories,
  priceFilters,
  selectedConditions,
  minPrice,
  maxPrice,
  locationFilter,
  onSelectedCategoriesChange,
  onPriceFiltersChange,
  onSelectedConditionsChange,
  onMinPriceChange,
  onMaxPriceChange,
  onLocationFilterChange,
  onClearFilters,
  onClose,
}: MarketplaceSidebarProps) {
  return (
    <aside
      id="marketplace-filter-panel"
      className={
        mobileOpen ? 'market-sidebar is-mobile-open' : 'market-sidebar'
      }
      aria-label="Marketplace filters"
    >
      <div className="market-filter-heading">
        <h2>Filters</h2>
        <div className="market-filter-heading-actions">
          <button type="button" className="market-filter-clear-btn" onClick={onClearFilters}>
            Clear all
          </button>
          {onClose && (
            <button
              type="button"
              className="market-filter-close-btn"
              onClick={onClose}
              aria-label="Apply and close filters"
            >
              Done
            </button>
          )}
        </div>
      </div>

      <section className="market-filter-section">
        <h3>Category</h3>
        <label className="market-check-row">
          <input
            type="checkbox"
            checked={selectedCategories.length === 0}
            onChange={() => onSelectedCategoriesChange([])}
          />
          <span>All items</span>
        </label>

        {categories.map(({ name, Icon }) => (
          <label className="market-check-row" key={name}>
            <input
              type="checkbox"
              checked={selectedCategories.includes(name)}
              onChange={() =>
                toggleValue(
                  name,
                  selectedCategories,
                  onSelectedCategoriesChange,
                )
              }
            />
            <Icon />
            <span>{name}</span>
          </label>
        ))}
      </section>

      <section className="market-filter-section">
        <h3>Price</h3>
        {['Free', 'Paid'].map((value) => (
          <label className="market-check-row" key={value}>
            <input
              type="checkbox"
              checked={priceFilters.includes(value)}
              onChange={() =>
                toggleValue(value, priceFilters, onPriceFiltersChange)
              }
            />
            <span>{value}</span>
          </label>
        ))}

        <div className="market-price-inputs">
          <input
            type="number"
            min="0"
            placeholder="Min price"
            value={minPrice}
            onChange={(event) => onMinPriceChange(event.target.value)}
            aria-label="Minimum price"
          />
          <span>to</span>
          <input
            type="number"
            min="0"
            placeholder="Max price"
            value={maxPrice}
            onChange={(event) => onMaxPriceChange(event.target.value)}
            aria-label="Maximum price"
          />
        </div>
      </section>

      <section className="market-filter-section">
        <h3>Condition</h3>
        {conditions.map((value) => (
          <label className="market-check-row" key={value}>
            <input
              type="checkbox"
              checked={selectedConditions.includes(value)}
              onChange={() =>
                toggleValue(
                  value,
                  selectedConditions,
                  onSelectedConditionsChange,
                )
              }
            />
            <span>{value}</span>
          </label>
        ))}
      </section>

      <section className="market-filter-section">
        <h3>Location</h3>
        <select
          value={locationFilter}
          onChange={(event) => onLocationFilterChange(event.target.value)}
          aria-label="Filter by location"
        >
          <option>All locations</option>
          <option>JNTU Anantapur</option>
          <option>Nearby campus</option>
          <option>Online</option>
        </select>
      </section>

      {onClose && (
        <div className="market-filter-mobile-footer">
          <button
            type="button"
            className="market-filter-apply-btn"
            onClick={onClose}
          >
            Apply Filters
          </button>
        </div>
      )}
    </aside>
  )
}