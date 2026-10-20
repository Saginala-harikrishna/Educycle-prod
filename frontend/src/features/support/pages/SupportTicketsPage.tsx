import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import MarketplaceHeader from '../../marketplace/components/MarketplaceHeader'
import Seo from '../../../components/common/Seo'
import Skeleton from '../../../components/common/Skeleton'
import { supportTicketsApi } from '../api/supportTicketsApi'
import type {
  CreateSupportTicket,
  SupportTicket,
  TicketCategory,
} from '../types/supportTicket'
import './SupportTicketsPage.css'

const categories: { value: TicketCategory; label: string }[] = [
  { value: 'account', label: 'Account' },
  { value: 'listing', label: 'Listing' },
  { value: 'college', label: 'College' },
  { value: 'technical', label: 'Technical issue' },
  { value: 'safety', label: 'Safety' },
  { value: 'other', label: 'Other' },
]

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function SupportTicketsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState<CreateSupportTicket>({
    subject: '',
    category: 'other',
    description: '',
  })

  useEffect(() => {
    let active = true
    supportTicketsApi.getMine()
      .then((results) => {
        if (active) setTickets(results)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load tickets.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const visibleTickets = tickets.filter((ticket) =>
    `${ticket.ticket_number} ${ticket.subject} ${ticket.category} ${ticket.status}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )

  async function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const created = await supportTicketsApi.create(form)
      setTickets((current) => [created, ...current])
      setForm({ subject: '', category: 'other', description: '' })
      navigate(`/support/tickets/${created.id}`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to submit ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="support-page-shell">
      <Seo title="Support tickets" noIndex />
      <MarketplaceHeader
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search your support tickets"
        searchPlaceholder="Search your tickets..."
      />

      <main className="support-page">
        <Link className="support-back-link" to="/marketplace">
          <span aria-hidden="true">←</span>
          Back to Marketplace
        </Link>

        <header className="support-intro">
          <div>
            <p className="support-eyebrow">EDUCYCLE HELP DESK</p>
            <h1>Support tickets</h1>
            <p>Tell us what you need help with and keep track of every request.</p>
          </div>
          <span className="support-ticket-total">
            {loading ? 'Loading' : `${tickets.length} ${tickets.length === 1 ? 'ticket' : 'tickets'}`}
          </span>
        </header>

        {error && <p className="support-message is-error" role="alert">{error}</p>}
        {notice && <p className="support-message is-success" role="status">{notice}</p>}

        <div className="support-workspace">
          <section className="support-card" aria-labelledby="new-ticket-title">
            <div className="support-section-heading">
              <h2 id="new-ticket-title">Open a request</h2>
              <p>Fields marked with * are required.</p>
            </div>

            <form onSubmit={(event) => void submitTicket(event)}>
              <div className="support-field">
                <label htmlFor="ticket-subject">Subject *</label>
                <input
                  id="ticket-subject"
                  name="subject"
                  type="text"
                  required
                  minLength={5}
                  maxLength={200}
                  value={form.subject}
                  onChange={(event) => setForm({ ...form, subject: event.target.value })}
                  placeholder="A short summary of the issue"
                />
              </div>

              <div className="support-field">
                <label htmlFor="ticket-category">Category *</label>
                <select
                  id="ticket-category"
                  name="category"
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value as TicketCategory })
                  }
                >
                  {categories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="support-field">
                <label htmlFor="ticket-description">Description *</label>
                <textarea
                  id="ticket-description"
                  name="description"
                  required
                  minLength={10}
                  maxLength={10000}
                  rows={6}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="What happened, and what have you tried so far?"
                />
                <p className="support-hint">Give us enough detail to get you to the right person.</p>
              </div>

              <div className="support-actions">
                <button
                  className={`support-submit${submitting ? ' is-uploading' : ''}`}
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <span className="support-spinner" aria-hidden="true" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit ticket
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          <section className="support-card" aria-labelledby="ticket-history-title">
            <div className="support-section-heading">
              <h2 id="ticket-history-title">Your requests</h2>
              <p>Select a ticket to view its latest details.</p>
            </div>

            {loading ? (
              <div className="support-ticket-list support-ticket-list-skeleton" role="status" aria-label="Loading your requests">
                {Array.from({ length: 4 }, (_, index) => (
                  <div className="support-ticket-skeleton-row" key={index}>
                    <div className="support-ticket-skeleton-meta">
                      <Skeleton variant="text" width={118} height={13} />
                      <Skeleton variant="rounded" width={72} height={22} borderRadius={999} />
                    </div>
                    <Skeleton variant="text" width="78%" height={17} />
                    <Skeleton variant="text" width="46%" height={12} />
                  </div>
                ))}
              </div>
            ) : visibleTickets.length === 0 ? (
              <div className="support-list-state">
                <strong>{tickets.length ? 'No matching tickets' : 'Nothing submitted yet'}</strong>
                <span>
                  {tickets.length
                    ? 'Try another search.'
                    : 'Your requests will appear here after you submit one.'}
                </span>
              </div>
            ) : (
              <div className="support-ticket-list">
                {visibleTickets.map((ticket) => (
                  <Link
                    className="support-ticket-row"
                    key={ticket.id}
                    to={`/support/tickets/${ticket.id}`}
                  >
                    <span className="support-ticket-row-top">
                      <span>#{ticket.ticket_number} · {ticket.category.replaceAll('_', ' ')}</span>
                      <span className={`support-status status-${ticket.status}`}>
                        {ticket.status.replaceAll('_', ' ')}
                      </span>
                    </span>
                    <strong>{ticket.subject}</strong>
                    <span className="support-ticket-row-date">
                      Updated {formatDate(ticket.updated_at)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}