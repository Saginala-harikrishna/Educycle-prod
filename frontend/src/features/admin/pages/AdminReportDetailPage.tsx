import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined'
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined'
import { supportTicketsApi } from '../../support/api/supportTicketsApi'
import type { AdminSupportTicket, TicketStatus } from '../../support/types/supportTicket'
import { queryKeys } from '../../../lib/queryKeys'
import { getSessionGeneration, isCurrentSession } from '../../../lib/sessionCache'
import AdminStatusBadge from '../components/AdminStatusBadge'
import Skeleton from '../../../components/common/Skeleton'
import '../AdminPages.css'
import './AdminReportDetailPage.css'

const MAX_RESPONSE_LENGTH = 10000

const statuses: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
]

function formatFullDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function readable(value: string) {
  return value.replaceAll('_', ' ')
}

function initialOf(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'S'
}

/** Full date on larger screens, compact date on phones (switched in CSS). */
function ResponsiveTime({ value }: { value: string }) {
  return (
    <time className="admin-mail-time" dateTime={value}>
      <span className="admin-date-full">{formatFullDate(value)}</span>
      <span className="admin-date-short">{formatShortDate(value)}</span>
    </time>
  )
}

function AdminReportDetailSkeleton() {
  return (
    <div className="admin-report-detail-layout" aria-busy="true" aria-label="Loading report details">
      <div className="admin-report-main">
        <section className="admin-mail">
          <div className="admin-mail-toolbar">
            <Skeleton variant="rounded" width={120} height={34} borderRadius={8} />
            <Skeleton variant="rounded" width={90} height={26} borderRadius={999} />
          </div>
          <div className="admin-mail-content">
            <div className="admin-skeleton-stack">
              <Skeleton variant="text" width={170} height={12} />
              <Skeleton variant="text" width="66%" height={32} />
            </div>
            <div className="admin-skeleton-card">
              <div className="admin-skeleton-head">
                <Skeleton variant="circular" width={40} height={40} />
                <div>
                  <Skeleton variant="text" width={140} height={14} />
                  <Skeleton variant="text" width={200} height={12} />
                </div>
              </div>
              <Skeleton variant="text" width="94%" height={14} />
              <Skeleton variant="text" width="86%" height={14} />
              <Skeleton variant="text" width="60%" height={14} />
            </div>
          </div>
        </section>
        <Skeleton variant="rounded" width="100%" height={260} borderRadius={14} />
      </div>
      <aside className="admin-report-side">
        <div className="admin-side-card admin-skeleton-stack">
          <Skeleton variant="text" width={100} height={16} />
          <Skeleton variant="text" width="80%" height={14} />
          <Skeleton variant="text" width="65%" height={14} />
          <Skeleton variant="text" width="72%" height={14} />
        </div>
      </aside>
    </div>
  )
}

export default function AdminReportDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const queryClient = useQueryClient()
  const ticketQuery = useQuery<AdminSupportTicket>({
    queryKey: queryKeys.admin.supportTicket(ticketId ?? ''),
    enabled: Boolean(ticketId),
    queryFn: ({ signal }) => {
      if (!ticketId) throw new Error('Support ticket not found.')
      return supportTicketsApi.getAdminById(ticketId, signal)
    },
  })
  const ticket = ticketQuery.data ?? null
  const [status, setStatus] = useState<TicketStatus>('open')
  const [resolutionSummary, setResolutionSummary] = useState('')
  const [draftTicketId, setDraftTicketId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (ticket && draftTicketId !== ticket.id) {
    setDraftTicketId(ticket.id)
    setStatus(ticket.status)
    setResolutionSummary(ticket.resolution_summary ?? '')
  }

  const updateMutation = useMutation({
    mutationFn: ({ id, nextStatus, summary }: { id: string; nextStatus: TicketStatus; summary?: string }) =>
      supportTicketsApi.updateStatus(id, nextStatus, summary),
    onMutate: () => ({ sessionGeneration: getSessionGeneration() }),
    onSuccess: (updated, _variables, context) => {
      if (!context || !isCurrentSession(context.sessionGeneration)) return
      queryClient.setQueryData(queryKeys.admin.supportTicket(updated.id), updated)
      queryClient.setQueryData<AdminSupportTicket[]>(queryKeys.admin.supportTickets, (current) =>
        current?.map((item) => item.id === updated.id ? updated : item),
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.support.mine })
      void queryClient.invalidateQueries({ queryKey: queryKeys.support.ticket(updated.id) })
    },
  })

  const savedNote = ticket?.resolution_summary ?? ''
  const saving = updateMutation.isPending
  const visibleError = error || (ticketQuery.error instanceof Error ? ticketQuery.error.message : '')
  const dirty = ticket
    ? status !== ticket.status || resolutionSummary.trim() !== savedNote.trim()
    : false
  const noteWillSave = status === 'resolved' || status === 'closed'
  const hasDraftNote = resolutionSummary.trim().length > 0

  const sendLabel = updateMutation.isPending
    ? 'Saving…'
    : status === 'resolved'
      ? 'Save & resolve'
      : status === 'closed'
        ? 'Save & close'
        : 'Save status'

  function changeStatus(next: TicketStatus) {
    setStatus(next)
    setNotice('')
  }

  function changeNote(next: string) {
    setResolutionSummary(next)
    setNotice('')
  }

  function discardChanges() {
    if (!ticket) return
    setStatus(ticket.status)
    setResolutionSummary(ticket.resolution_summary ?? '')
    setError('')
    setNotice('')
  }

  async function saveChanges() {
    if (!ticket || updateMutation.isPending || !dirty) return
    setError('')
    setNotice('')
    try {
      const updated = await updateMutation.mutateAsync({
        id: ticket.id,
        nextStatus: status,
        summary: resolutionSummary.trim() || undefined,
      })
      setStatus(updated.status)
      setResolutionSummary(updated.resolution_summary ?? '')
      setNotice('Ticket changes saved.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save ticket changes.')
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void saveChanges()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      void saveChanges()
    }
  }

  return (
    <>
      

      <div className="admin-report-detail">
        {visibleError && <p className="admin-inline-error" role="alert">{visibleError}</p>}
        {notice && <p className="admin-report-save-notice" role="status">{notice}</p>}

        {ticketQuery.isLoading ? (
          <AdminReportDetailSkeleton />
        ) : !ticket ? (
          <section className="admin-report-detail-error" role="alert">
            <EmailOutlinedIcon aria-hidden="true" />
            <h2>Support ticket could not be opened</h2>
            <p>{error || 'This ticket may have been removed.'}</p>
            <Link className="admin-report-primary-link" to="/admin/support/tickets">Return to support tickets</Link>
          </section>
        ) : (
          <div className="admin-report-detail-layout">
            <div className="admin-report-main">
              {/* ---------- Mail view ---------- */}
              <article className="admin-mail">
                <div className="admin-mail-toolbar">
                  <Link className="admin-mail-back" to="/admin/support/tickets">
                    <ArrowBackIcon aria-hidden="true" />
                    <span>Support tickets</span>
                  </Link>
                  <AdminStatusBadge status={ticket.status} />
                </div>

                <div className="admin-mail-content">
                  <header className="admin-mail-subject">
                    <p className="admin-mail-kicker">SUPPORT TICKET · #{ticket.ticket_number}</p>
                    <h2>{ticket.subject}</h2>
                    <div className="admin-mail-chips">
                      <span className="admin-chip">{readable(ticket.category)}</span>
                      <span className="admin-chip is-priority">Priority: {readable(ticket.priority)}</span>
                    </div>
                  </header>

                  <div className="admin-mail-thread">
                    <section className="admin-mail-message" aria-label="Student report">
                      <header className="admin-mail-heading">
                        <div className="admin-mail-avatar is-student" aria-hidden="true">
                          {initialOf(ticket.student.full_name)}
                        </div>
                        <div className="admin-mail-who">
                          <strong>{ticket.student.full_name}</strong>
                          <span>{ticket.student.email}</span>
                        </div>
                        <ResponsiveTime value={ticket.created_at} />
                      </header>
                      <div className="admin-mail-body">{ticket.description}</div>
                      {ticket.related_listing_id && (
                        <a
                          className="admin-mail-attachment"
                          href={`/marketplace/${ticket.related_listing_id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>Related listing</span>
                          <b>Open listing <span aria-hidden="true">↗</span></b>
                        </a>
                      )}
                    </section>

                    {ticket.resolution_summary ? (
                      <section className="admin-mail-message is-reply" aria-label="Response sent to the student">
                        <header className="admin-mail-heading">
                          <div className="admin-mail-avatar is-support" aria-hidden="true">
                            <SupportAgentOutlinedIcon />
                          </div>
                          <div className="admin-mail-who">
                            <strong>EduCycle Support</strong>
                            <span>to {ticket.student.full_name}</span>
                          </div>
                          {ticket.resolved_at && <ResponsiveTime value={ticket.resolved_at} />}
                        </header>
                        <div className="admin-mail-body">{ticket.resolution_summary}</div>
                      </section>
                    ) : (
                      <section className="admin-mail-empty" role="status">
                        <strong>No response sent yet</strong>
                          <p>Write a reply below and set the status to Resolved or Closed to send it to the student.</p>
                      </section>
                    )}
                  </div>

                  <footer className="admin-mail-statusline">
                    <span className="admin-mail-dot" aria-hidden="true" />
                    <span>Updated {formatShortDate(ticket.updated_at)}</span>
                    <span className="admin-mail-id">Ticket #{ticket.ticket_number}</span>
                  </footer>
                </div>
              </article>

              {/* ---------- Reply composer ---------- */}
              <form className="admin-reply" onSubmit={handleSubmit} aria-labelledby="admin-reply-title">
                <div className="admin-reply-bar">
                  <h3 id="admin-reply-title">
                    {ticket.resolution_summary ? 'Edit response' : 'Write a response'}
                  </h3>
                  <span className="admin-reply-visibility">Visible to the student</span>
                </div>

                <div className="admin-reply-fields">
                  <div className="admin-reply-line">
                    <span className="admin-reply-line-label">To</span>
                    <span className="admin-reply-recipient">
                      <span className="admin-reply-recipient-avatar" aria-hidden="true">
                        {initialOf(ticket.student.full_name)}
                      </span>
                      <span className="admin-reply-recipient-text">
                        <strong>{ticket.student.full_name}</strong>
                        <small>{ticket.student.email}</small>
                      </span>
                    </span>
                  </div>

                  <div className="admin-reply-line">
                    <span className="admin-reply-line-label">Re</span>
                    <span className="admin-reply-subject">{ticket.subject}</span>
                  </div>

                  <fieldset className="admin-reply-status" disabled={saving}>
                    <legend>Set status</legend>
                    <div className="admin-reply-status-options">
                      {statuses.map((option) => (
                        <label
                          key={option.value}
                          className={`admin-status-option status-${option.value}${status === option.value ? ' is-selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name="admin-report-status"
                            value={option.value}
                            checked={status === option.value}
                            onChange={() => changeStatus(option.value)}
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="admin-reply-editor">
                    <label htmlFor="admin-report-resolution">Response</label>
                    <textarea
                      id="admin-report-resolution"
                      rows={8}
                      maxLength={MAX_RESPONSE_LENGTH}
                      value={resolutionSummary}
                      disabled={saving}
                      onChange={(event) => changeNote(event.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Write an update for the student..."
                    />
                    <div className="admin-reply-editor-foot">
                      <p
                        className={`admin-reply-hint${!noteWillSave && hasDraftNote ? ' is-warning' : ''}`}
                        role={!noteWillSave && hasDraftNote ? 'status' : undefined}
                      >
                        {noteWillSave
                          ? 'This response is saved with the ticket and shown to the student.'
                          : hasDraftNote
                            ? 'This note will not be saved while the ticket is Open or In progress. Set the status to Resolved or Closed to send it.'
                            : ticket.resolution_summary
                              ? 'Reopening this request clears its previous response.'
                              : 'A response is saved when the status is set to Resolved or Closed.'}
                      </p>
                      <span className="admin-reply-count">
                        {resolutionSummary.length.toLocaleString()} / {MAX_RESPONSE_LENGTH.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="admin-reply-actions">
                  <p className="admin-reply-shortcut">Ctrl / ⌘ + Enter to save</p>
                  <div className="admin-reply-buttons">
                    <button
                      type="button"
                      className="admin-reply-discard"
                      disabled={saving || !dirty}
                      onClick={discardChanges}
                    >
                      Discard changes
                    </button>
                    <button
                      type="submit"
                      className={`admin-reply-send${saving ? ' is-saving' : ''}`}
                      disabled={saving || !dirty}
                    >
                      {saving && <span className="admin-reply-spinner" aria-hidden="true" />}
                      {sendLabel}
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* ---------- Case details ---------- */}
            <aside className="admin-report-side" aria-label="Case details">
              <section className="admin-side-card">
                <h2>Case details</h2>
                <dl className="admin-details-list">
                  <div>
                    <dt>Student</dt>
                    <dd>
                      {ticket.student.full_name}
                      <small>{ticket.student.email}</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Ticket</dt>
                    <dd>#{ticket.ticket_number}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd className="is-capitalized">{readable(ticket.category)}</dd>
                  </div>
                  <div>
                    <dt>Priority</dt>
                    <dd className="is-capitalized">{readable(ticket.priority)}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd><AdminStatusBadge status={ticket.status} /></dd>
                  </div>
                  <div>
                    <dt>Submitted</dt>
                    <dd>{formatShortDate(ticket.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Updated</dt>
                    <dd>{formatShortDate(ticket.updated_at)}</dd>
                  </div>
                  {ticket.resolved_at && (
                    <div>
                      <dt>Resolved</dt>
                      <dd>{formatShortDate(ticket.resolved_at)}</dd>
                    </div>
                  )}
                </dl>
                {ticket.related_listing_id && (
                  <a
                    className="admin-side-link"
                    href={`/marketplace/${ticket.related_listing_id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open related listing <span aria-hidden="true">↗</span>
                  </a>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </>
  )
}