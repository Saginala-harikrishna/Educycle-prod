import type { ReactNode } from 'react'
import Skeleton from '../../../components/common/Skeleton'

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
  if (error) return <div className="admin-table-message is-error" role="alert">{error}</div>

  return (
    <div
      className="admin-table-scroll"
      role="region"
      aria-label="Scrollable data table"
      tabIndex={0}
    >
      <table className="admin-data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.key}>{column.heading}</th>)}</tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 8 }).map((_, rowIndex) => (
                <tr key={rowIndex} aria-hidden="true">
                  {columns.map((column, colIndex) => (
                    <td key={column.key}>
                      <Skeleton
                        variant="text"
                        width={colIndex === 0 ? '85%' : colIndex === columns.length - 1 ? 60 : '70%'}
                        height={14}
                      />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr key={getRowKey(row)}>
                  {columns.map((column) => <td key={column.key}>{column.render(row)}</td>)}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 && <div className="admin-table-message">{emptyMessage}</div>}
    </div>
  )
}