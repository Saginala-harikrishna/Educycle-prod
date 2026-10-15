import type { ReactNode } from 'react'

export type AdminTableColumn<Row> = {
  key: string
  heading: string
  render: (row: Row) => ReactNode
}

type AdminDataTableProps<Row> = {
  rows: Row[]
  columns: AdminTableColumn<Row>[]
  getRowKey: (row: Row) => string
  loading?: boolean
  error?: string
  emptyMessage?: string
}

export default function AdminDataTable<Row>({
  rows,
  columns,
  getRowKey,
  loading = false,
  error = '',
  emptyMessage = 'No records found.',
}: AdminDataTableProps<Row>) {
  if (loading) return <div className="admin-table-message" role="status">Loading records…</div>
  if (error) return <div className="admin-table-message is-error" role="alert">{error}</div>

  return (
    <div className="admin-table-scroll">
      <table className="admin-data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.heading}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((column) => <td key={column.key}>{column.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <div className="admin-table-message">{emptyMessage}</div>}
    </div>
  )
}