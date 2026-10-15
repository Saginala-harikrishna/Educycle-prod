type AdminStatCardProps = {
  label: string
  value: number | string
  detail: string
  tone: 'green' | 'blue' | 'orange' | 'red'
}

export default function AdminStatCard({
  label,
  value,
  detail,
  tone,
}: AdminStatCardProps) {
  return (
    <article className={`admin-stat-card tone-${tone}`}>
      <div className="admin-stat-card-top">
        <span>{label}</span>
        <span className="admin-stat-mark" aria-hidden="true" />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  )
}