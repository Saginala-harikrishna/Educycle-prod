import type { ReactNode } from 'react'
import Skeleton from '../../../components/common/Skeleton'

type AdminStatCardProps = {
  label: string
  value: ReactNode
  detail: string
  tone: 'green' | 'blue' | 'orange' | 'red'
  loading?: boolean
}

export default function AdminStatCard({
  label,
  value,
  detail,
  tone,
  loading = false,
}: AdminStatCardProps) {
  return (
    <article className={`admin-stat-card tone-${tone}`} aria-busy={loading}>
      <div className="admin-stat-card-top">
        <span>{label}</span>
        <span className="admin-stat-mark" aria-hidden="true" />
      </div>
      <strong>
        {loading ? (
          <Skeleton variant="text" width={68} height={28} />
        ) : (
          value
        )}
      </strong>
      <small>
        {loading ? (
          <Skeleton variant="text" width={130} height={12} style={{ marginTop: 4 }} />
        ) : (
          detail
        )}
      </small>
    </article>
  )
}