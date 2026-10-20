import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminDataTable, { type AdminTableColumn } from '../components/AdminDataTable'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminSearchBar from '../components/AdminSearchBar'
import AdminStatusBadge from '../components/AdminStatusBadge'
import { supportTicketsApi } from '../../support/api/supportTicketsApi'
import type {
  AdminSupportTicket,
  TicketPriority,
  TicketStatus,
} from '../../support/types/supportTicket'
import './AdminSupportTicketsPage.css'

const statuses: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed']
const priorities: TicketPriority[] = ['low', 'normal', 'high', 'urgent']

type AdminSupportTicketsPageProps = {
  useReportsEndpoint?: boolean
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function AdminSupportTicketsPage({
  useReportsEndpoint = false,
}: AdminSupportTicketsPageProps) {
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([])
  const [selected, setSelected] = useState<AdminSupportTicket | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [savingId, setSavingId] = useState('')
  const [resolutionSummary, setResolutionSummary] = useState('')

  useEffect(() => {
    let active = true;
    (useReportsEndpoint ? supportTicketsApi.getAdminReports() : supportTicketsApi.getAll())
      .then((data) => { if (active) setTickets(data) })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load support tickets.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [useReportsEndpoint])

  const filtered = tickets.filter((ticket) =>
    `${ticket.ticket_number} ${ticket.subject} ${ticket.student.full_name} ${ticket.student.email} ${ticket.category} ${ticket.status} ${ticket.priority}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )

  function replaceTicket(updated: AdminSupportTicket) {
    setTickets((current) => current.map((ticket) => ticket.id === updated.id ? updated : ticket))
    setSelected((current) => current?.id === updated.id ? updated : current)
  }

  async function updateStatus(ticket: AdminSupportTicket, nextStatus: TicketStatus) {
    setSavingId(ticket.id)
    setError('')
    try {
      const updateTicket = useReportsEndpoint
        ? supportTicketsApi.updateReportStatus
        : supportTicketsApi.updateStatus
      const updated = await updateTicket(
        ticket.id,
        nextStatus,
        ticket.id === selected?.id ? resolutionSummary : ticket.resolution_summary ?? undefined,
      )
      replaceTicket(updated)
      setResolutionSummary(updated.resolution_summary ?? '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update ticket status.')
    } finally {
      setSavingId('')
    }
  }

  async function updatePriority(ticket: AdminSupportTicket, priority: TicketPriority) {
    setSavingId(ticket.id)
    setError('')
    try {
      replaceTicket(
        useReportsEndpoint
          ? await supportTicketsApi.updateReportStatus(ticket.id, ticket.status, resolutionSummary)
          : await supportTicketsApi.updatePriority(ticket.id, priority),
      )
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update ticket priority.')
    } finally {
      setSavingId('')
    }
  }

  async function openDetails(ticketId: string) {
    setError('')
    try {
      const ticket = await supportTicketsApi.getAdminById(ticketId)
      setSelected(ticket)
      setResolutionSummary(ticket.resolution_summary ?? '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load ticket details.')
    }
  }

  const columns: AdminTableColumn<AdminSupportTicket>[] = [
    {
      key: 'ticket',
      heading: 'Ticket',
      render: (ticket) => (
        <div className="admin-user-cell">
          <strong>#{ticket.ticket_number} · {ticket.subject}</strong>
          <span>{ticket.category.replaceAll('_', ' ')} · {formatDate(ticket.created_at)}</span>
        </div>
      ),
    },
    {
      key: 'student',
      heading: 'Student',
      render: (ticket) => (
        <div className="admin-user-cell">
          <strong>{ticket.student.full_name}</strong>
          <span>{ticket.student.email}</span>
        </div>
      ),
    },
    {
      key: 'priority',
      heading: 'Priority',
      render: (ticket) => useReportsEndpoint ? (
        <AdminStatusBadge status={ticket.priority} />
      ) : (
        <select
          className="admin-ticket-select"
          aria-label={`Priority for ticket ${ticket.ticket_number}`}
          value={ticket.priority}
          disabled={savingId === ticket.id}
          onChange={(event) => void updatePriority(ticket, event.target.value as TicketPriority)}
        >
          {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
        </select>
      ),
    },
    {
      key: 'status',
      heading: 'Status',
      render: (ticket) => useReportsEndpoint ? (
        <AdminStatusBadge status={ticket.status} />
      ) : (
        <select
          className="admin-ticket-select"
          aria-label={`Status for ticket ${ticket.ticket_number}`}
          value={ticket.status}
          disabled={savingId === ticket.id}
          onChange={(event) => void updateStatus(ticket, event.target.value as TicketStatus)}
        >
          {statuses.map((ticketStatus) => <option key={ticketStatus} value={ticketStatus}>{ticketStatus.replaceAll('_', ' ')}</option>)}
        </select>
      ),
    },
    {
      key: 'details',
      heading: 'Details',
      render: (ticket) => (
        useReportsEndpoint ? (
          <Link className="admin-text-button admin-report-detail-link" to={`/admin/reports/${ticket.id}`}>
            View report
          </Link>
        ) : (
          <button className="admin-text-button" type="button" onClick={() => void openDetails(ticket.id)}>
            View ticket
          </button>
        )
      ),
    },
  ]

  return (
    <>
      <AdminPageHeader
        eyebrow={useReportsEndpoint ? 'STUDENT REQUESTS' : 'STUDENT CARE'}
        title={useReportsEndpoint ? 'Reports' : 'Support tickets'}
        description={useReportsEndpoint
          ? 'Review student-submitted requests, update their status, and track resolution.'
          : 'Review student requests, update urgency, and track resolution.'}
      />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <section className="admin-panel">
        <div className="admin-panel-toolbar">
          <span>{loading ? 'Loading tickets…' : `${tickets.length} total tickets`}</span>
          <AdminSearchBar value={search} onChange={setSearch} placeholder="Search ticket or student" />
        </div>
        <AdminDataTable
          rows={filtered}
          columns={columns}
          getRowKey={(ticket) => ticket.id}
          loading={loading}
          emptyMessage="No support tickets match this search."
        />
      </section>

      {!useReportsEndpoint && selected && (
        <div className="admin-ticket-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null)
        }}>
          <section className="admin-ticket-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-ticket-title">
            <header className="admin-ticket-dialog-header">
              <div>
                <p className="admin-page-eyebrow">TICKET #{selected.ticket_number}</p>
                <h2 id="admin-ticket-title">{selected.subject}</h2>
              </div>
              <button className="admin-ticket-close" type="button" aria-label="Close ticket details" onClick={() => setSelected(null)}>×</button>
            </header>
            <div className="admin-ticket-student">
              <strong>{selected.student.full_name}</strong>
              <span>{selected.student.email}</span>
              <span>Submitted {formatDate(selected.created_at)}</span>
            </div>
            <dl className="admin-ticket-metadata">
              <div><dt>Category</dt><dd>{selected.category.replaceAll('_', ' ')}</dd></div>
              <div><dt>Priority</dt><dd><AdminStatusBadge status={selected.priority} /></dd></div>
              <div><dt>Status</dt><dd><AdminStatusBadge status={selected.status} /></dd></div>
            </dl>
            <div className="admin-ticket-description">{selected.description}</div>
            <label className="admin-ticket-resolution-label" htmlFor="ticket-resolution">
              Resolution note
              <textarea
                id="ticket-resolution"
                rows={3}
                maxLength={10000}
                value={resolutionSummary}
                onChange={(event) => setResolutionSummary(event.target.value)}
                placeholder="Add a note for the student when resolving or closing this ticket"
              />
            </label>
            <footer className="admin-ticket-dialog-actions">
              <button className="admin-button is-secondary" type="button" onClick={() => setSelected(null)}>Close</button>
              <button
                className="admin-button is-primary"
                type="button"
                disabled={savingId === selected.id || !['resolved', 'closed'].includes(selected.status)}
                onClick={() => void updateStatus(selected, selected.status)}
              >
                {savingId === selected.id ? 'Saving…' : 'Save resolution note'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}