type AdminConfirmDialogProps = {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  busy = false,
  onCancel,
  onConfirm,
}: AdminConfirmDialogProps) {
  if (!open) return null

  return (
    <div className="admin-dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className="admin-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="admin-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="admin-dialog-actions">
          <button type="button" className="admin-button is-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="admin-button is-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Saving…' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}