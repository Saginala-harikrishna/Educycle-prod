type AdminSearchBarProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export default function AdminSearchBar({
  value,
  onChange,
  placeholder = 'Search records',
}: AdminSearchBarProps) {
  return (
    <label className="admin-search-field">
      <span aria-hidden="true">⌕</span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  )
}