type AdminStatusBadgeProps = { status: string }

export default function AdminStatusBadge({ status }: AdminStatusBadgeProps) {
  const normalized = status.toLowerCase().replaceAll(/[^a-z0-9-]/g, '-')
  return <span className={`admin-status-badge status-${normalized}`}>{status}</span>
}