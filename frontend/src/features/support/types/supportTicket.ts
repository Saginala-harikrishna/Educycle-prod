export type TicketCategory =
  | 'account'
  | 'listing'
  | 'college'
  | 'technical'
  | 'safety'
  | 'other'

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent'

export type SupportTicket = {
  id: string
  ticket_number: number
  user_id: string
  assigned_admin_id: string | null
  related_listing_id: string | null
  subject: string
  category: TicketCategory
  description: string
  priority: TicketPriority
  status: TicketStatus
  resolution_summary: string | null
  resolved_by: string | null
  created_at: string
  updated_at: string
  resolved_at: string | null
}

export type AdminSupportTicket = SupportTicket & {
  student: {
    id: string
    full_name: string
    email: string
    college_id: string | null
  }
}

export type CreateSupportTicket = {
  subject: string
  category: TicketCategory
  description: string
  related_listing_id?: string
}