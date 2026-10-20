import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined'
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined'
import MarketplaceHeader from '../../marketplace/components/MarketplaceHeader'
import Seo from '../../../components/common/Seo'
import Skeleton from '../../../components/common/Skeleton'
import { supportTicketsApi } from '../api/supportTicketsApi'
import type { SupportTicket } from '../types/supportTicket'
import './SupportTicketDetailPage.css'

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

/** 0 = submitted, 1 = in progress, 2 = resolved */
function progressIndex(status: string) {
  if (status === 'resolved' || status === 'closed') return 2
  if (status === 'in_progress') return 1
  return 0
}

/** Full date on larger screens, compact date on phones (switched in CSS). */
function ResponsiveTime({ value }: { value: string }) {
  return (
    <time className="ticket-message-time" dateTime={value}>
      <span className="ticket-date-full">{formatFullDate(value)}</span>
      <span className="ticket-date-short">{formatShortDate(value)}</span>
    </time>
  )
}

function TicketDetailSkeleton() {
  return (
    <div className="ticket-layout" aria-busy="true" aria-label="Loading ticket details">
      <article className="ticket-mail">
        <div className="ticket-mail-toolbar">
          <Skeleton variant="rounded" width={90} height={34} borderRadius={7} />
          <Skeleton variant="rounded" width={88} height={26} borderRadius={999} />
        </div>
        <div className="ticket-mail-content">
          <div className="ticket-skeleton-subject">
            <Skeleton variant="text" width="70%" height={32} />
            <Skeleton variant="rounded" width={78} height={26} borderRadius={999} />
          </div>
          <div className="ticket-skeleton-card">
            <div className="ticket-skeleton-head">
              <Skeleton variant="circular" width={40} height={40} />
              <div>
                <Skeleton variant="text" width={110} height={14} />
                <Skeleton variant="text" width={150} height={12} />
              </div>
            </div>
            <Skeleton variant="text" width="94%" height={14} />
            <Skeleton variant="text" width="86%" height={14} />
            <Skeleton variant="text" width="58%" height={14} />
          </div>
        </div>
      </article>
      <aside className="ticket-sidebar">
        <div className="ticket-side-card ticket-skeleton-side">
          <Skeleton variant="text" width={90} height={16} />
          <Skeleton variant="text" width="80%" height={14} />
          <Skeleton variant="text" width="65%" height={14} />
          <Skeleton variant="text" width="72%" height={14} />
        </div>
      </aside>
    </div>
  )
}

export default function SupportTicketDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const [ticket, setTicket] = useState<SupportTicket | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const request = ticketId
      ? supportTicketsApi.getMineById(ticketId)
      : Promise.reject(new Error('Ticket not found.'))
    request
      .then((result) => { if (active) setTicket(result) })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load this ticket.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [ticketId])

  const current = ticket ? progressIndex(ticket.status) : 0
  const isComplete = current === 2
  const steps = ticket
    ? [
        { label: 'Submitted', note: formatShortDate(ticket.created_at) },
        { label: 'In progress', note: current >= 1 ? 'Being reviewed by our team' : 'Waiting for review' },
        {
          label: 'Resolved',
          note: isComplete && ticket.resolved_at
            ? formatShortDate(ticket.resolved_at)
            : isComplete
              ? 'Request closed'
              : 'Response will appear here',
        },
      ]
    : []

  return (
    <div className="ticket-shell">
      <Seo title={ticket ? `Ticket #${ticket.ticket_number}` : 'Ticket details'} noIndex />
      <MarketplaceHeader
        search=""
        onSearchChange={() => undefined}
        searchLabel="Search support tickets"
        searchPlaceholder="Search your tickets..."
      />

      <main className="ticket-detail-page">
        

        {loading ? (
          <TicketDetailSkeleton />
        ) : error || !ticket ? (
          <section className="ticket-detail-error" role="alert">
            <EmailOutlinedIcon aria-hidden="true" />
            <h1>Ticket unavailable</h1>
            <p>{error || 'This ticket could not be found.'}</p>
            <Link to="/support/tickets" className="ticket-primary-link">Return to your tickets</Link>
          </section>
        ) : (
          <div className="ticket-layout">
            <article className="ticket-mail">
              <div className="ticket-mail-toolbar">
                <Link to="/support/tickets" className="ticket-mail-back">
                  <ArrowBackIcon aria-hidden="true" />
                  <span>Inbox</span>
                </Link>
                <div className="ticket-mail-tools">
                  <span className={`ticket-status status-${ticket.status}`}>
                    {readable(ticket.status)}
                  </span>
                  <button
                    type="button"
                    className="ticket-icon-button"
                    onClick={() => window.print()}
                    aria-label="Print this ticket"
                    title="Print"
                  >
                    <PrintOutlinedIcon aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="ticket-mail-content">
                <header className="ticket-mail-subject-row">
                  <p className="ticket-mail-kicker">
                    SUPPORT REQUEST · #{ticket.ticket_number}
                  </p>
                  <h1>{ticket.subject}</h1>
                  <span className="ticket-category-label">{readable(ticket.category)}</span>
                </header>

                <div className="ticket-thread">
                  <section className="ticket-message" aria-label="Your submitted request">
                    <header className="ticket-message-heading">
                      <div className="ticket-avatar is-user" aria-hidden="true">
                        <PersonOutlineOutlinedIcon />
                      </div>
                      <div className="ticket-message-who">
                        <strong>You</strong>
                        <span>to EduCycle Support</span>
                      </div>
                      <ResponsiveTime value={ticket.created_at} />
                    </header>
                    <div className="ticket-message-body">{ticket.description}</div>
                  </section>

                  {ticket.resolution_summary ? (
                    <section className="ticket-message is-reply" aria-label="Support response">
                      <header className="ticket-message-heading">
                        <div className="ticket-avatar is-support" aria-hidden="true">
                          <SupportAgentOutlinedIcon />
                        </div>
                        <div className="ticket-message-who">
                          <strong>EduCycle Support</strong>
                          <span>to you</span>
                        </div>
                        {ticket.resolved_at && <ResponsiveTime value={ticket.resolved_at} />}
                      </header>
                      <div className="ticket-message-body">{ticket.resolution_summary}</div>
                    </section>
                  ) : (
                    <section className="ticket-pending-reply" role="status">
                      <div className="ticket-avatar is-pending" aria-hidden="true">
                        <SupportAgentOutlinedIcon />
                      </div>
                      <div>
                        <strong>Awaiting a reply from EduCycle Support</strong>
                        <p>
                          We have your request. Our team will review it and add a response to
                          this conversation. Current status: <b>{readable(ticket.status)}</b>.
                        </p>
                      </div>
                    </section>
                  )}
                </div>

                <footer className="ticket-mail-statusline">
                  <span className="ticket-status-dot" aria-hidden="true" />
                  <span>Last updated {formatShortDate(ticket.updated_at)}</span>
                  <span className="ticket-mail-id">Ticket #{ticket.ticket_number}</span>
                </footer>
              </div>
            </article>

            <aside className="ticket-sidebar" aria-label="Ticket summary">
              <section className="ticket-side-card">
                <h2>Progress</h2>
                <ol className="ticket-progress">
                  {steps.map((step, index) => {
                    const done = index < current || (index === current && isComplete)
                    const active = index === current && !isComplete
                    return (
                      <li
                        key={step.label}
                        className={done ? 'is-done' : active ? 'is-current' : ''}
                        aria-current={active ? 'step' : undefined}
                      >
                        <span className="ticket-progress-mark" aria-hidden="true">
                          {done ? <CheckRoundedIcon /> : null}
                        </span>
                        <div>
                          <strong>{step.label}</strong>
                          <span>{step.note}</span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>

              <section className="ticket-side-card">
                <h2>Details</h2>
                <dl className="ticket-details-list">
                  <div>
                    <dt>Ticket</dt>
                    <dd>#{ticket.ticket_number}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd className="is-capitalized">{readable(ticket.category)}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd className="is-capitalized">{readable(ticket.status)}</dd>
                  </div>
                  <div>
                    <dt>Submitted</dt>
                    <dd>{formatShortDate(ticket.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Last updated</dt>
                    <dd>{formatShortDate(ticket.updated_at)}</dd>
                  </div>
                  {ticket.resolved_at && (
                    <div>
                      <dt>Resolved</dt>
                      <dd>{formatShortDate(ticket.resolved_at)}</dd>
                    </div>
                  )}
                </dl>
              </section>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}