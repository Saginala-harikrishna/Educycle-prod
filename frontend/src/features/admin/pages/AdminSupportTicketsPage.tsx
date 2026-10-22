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
} from '../../support/types/supportTicket'
import './AdminSupportTicketsPage.css'

const priorities: TicketPriority[] = ['low', 'normal', 'high', 'urgent']

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function AdminSupportTicketsPage() {
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [savingId, setSavingId] = useState('')

  useEffect(() => {
    let active = true;
    supportTicketsApi.getAll()
      .then((data) => { if (active) setTickets(data) })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load support tickets.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const filtered = tickets.filter((ticket) =>
    `${ticket.ticket_number} ${ticket.subject} ${ticket.student.full_name} ${ticket.student.email} ${ticket.category} ${ticket.status} ${ticket.priority}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )

  function replaceTicket(updated: AdminSupportTicket) {
    setTickets((current) => current.map((ticket) => ticket.id === updated.id ? updated : ticket))
  }

  async function updatePriority(ticket: AdminSupportTicket, priority: TicketPriority) {
    setSavingId(ticket.id)
    setError('')
    try {
      replaceTicket(await supportTicketsApi.updatePriority(ticket.id, priority))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update ticket priority.')
    } finally {
      setSavingId('')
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
      render: (ticket) => (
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
      render: (ticket) => <AdminStatusBadge status={ticket.status} />,
    },
    {
      key: 'details',
      heading: 'Details',
      render: (ticket) => (
        <Link className="admin-text-button" to={`/admin/support/tickets/${ticket.id}`}>
          View ticket
        </Link>
      ),
    },
  ]

  return (
    <>
      <AdminPageHeader
        eyebrow="STUDENT CARE"
        title="Support tickets"
        description="Review student requests, update urgency, and track resolution."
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

    </>
  )
}