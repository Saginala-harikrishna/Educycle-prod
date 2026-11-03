import { apiFetch } from '../../../lib/api'
import type {
  AdminSupportTicket,
  CreateSupportTicket,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from '../types/supportTicket'

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body
        ? body.detail
        : null
    throw new Error(
      typeof detail === 'string'
        ? detail
        : `Support request failed (${response.status}).`,
    )
  }

  return response.json() as Promise<T>
}

export const supportTicketsApi = {
  getMine: (signal?: AbortSignal) => request<SupportTicket[]>('/support/tickets', { signal }),
  getMineById: (id: string, signal?: AbortSignal) => request<SupportTicket>(`/support/tickets/${id}`, { signal }),
  create: (ticket: CreateSupportTicket) =>
    request<SupportTicket>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(ticket),
    }),
  getAll: (signal?: AbortSignal) => request<AdminSupportTicket[]>('/admin/support/tickets', { signal }),
  getAdminById: (id: string, signal?: AbortSignal) =>
    request<AdminSupportTicket>(`/admin/support/tickets/${id}`, { signal }),
  updateStatus: (
    id: string,
    ticketStatus: TicketStatus,
    resolutionSummary?: string,
  ) =>
    request<AdminSupportTicket>(`/admin/support/tickets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: ticketStatus,
        resolution_summary: resolutionSummary ?? null,
      }),
    }),
  updatePriority: (id: string, priority: TicketPriority) =>
    request<AdminSupportTicket>(`/admin/support/tickets/${id}/priority`, {
      method: 'PATCH',
      body: JSON.stringify({ priority }),
    }),
}