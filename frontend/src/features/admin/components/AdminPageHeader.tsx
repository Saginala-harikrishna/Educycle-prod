import type { ReactNode } from 'react'

type AdminPageHeaderProps = {
  eyebrow?: string
  title: string
  description: string
  actions?: ReactNode
}

export default function AdminPageHeader({
  eyebrow = 'WORKSPACE',
  title,
  description,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="admin-page-header">
      <div>
        <p className="admin-page-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="admin-page-description">{description}</p>
      </div>
      {actions && <div className="admin-page-actions">{actions}</div>}
    </div>
  )
}