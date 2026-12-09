import { supabase } from '../lib/supabase'
import { listNotifications } from './messagingService'

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

function resultOrThrow(result) {
  if (result.error) throw result.error
  return result.data || []
}

export async function loadCustomerDashboardActivity(companyId) {
  const client = getClient()
  const [messages, ticketReplies, payments] = await Promise.all([
    client.from('messages')
      .select('id, body, created_at, conversation:conversations!inner(subject, company_id)')
      .eq('conversation.company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(8),
    client.from('ticket_messages')
      .select('id, body, created_at, is_internal_note, ticket:support_tickets!inner(subject, company_id)')
      .eq('is_internal_note', false)
      .eq('ticket.company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(8),
    client.from('payments')
      .select('id, status, created_at, updated_at, invoice:invoices!inner(number, company_id)')
      .eq('invoice.company_id', companyId)
      .order('updated_at', { ascending: false })
      .limit(8),
  ])
  const activityRows = [
    ...resultOrThrow(messages).map(item => ({
      id: `message-${item.id}`,
      kind: 'message',
      title: 'Pesan konsultasi terbaru',
      detail: item.conversation?.subject || item.body,
      createdAt: item.created_at,
    })),
    ...resultOrThrow(ticketReplies).map(item => ({
      id: `ticket-${item.id}`,
      kind: 'ticket',
      title: 'Balasan tiket support',
      detail: item.ticket?.subject || item.body,
      createdAt: item.created_at,
    })),
    ...resultOrThrow(payments).map(item => ({
      id: `payment-${item.id}`,
      kind: 'payment',
      title: ({
        submitted: 'Bukti pembayaran dikirim',
        verified: 'Pembayaran diverifikasi',
        rejected: 'Bukti pembayaran ditolak',
      })[item.status] || 'Status pembayaran diperbarui',
      detail: `${item.invoice?.number || 'Invoice'} · ${item.status}`,
      createdAt: item.updated_at || item.created_at,
    })),
  ]
  return activityRows.sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 8)
}

export async function loadAdminDashboardData(profileId) {
  const client = getClient()
  const [
    projects,
    invoices,
    ticketCounts,
    consultationDays,
    newConsultations,
    activeTickets,
    unassignedTickets,
    notifications,
    auditLogs,
  ] = await Promise.all([
    client.from('dashboard_project_status_counts').select('status, total'),
    client.from('dashboard_invoice_status_counts').select('status, total'),
    client.from('dashboard_support_status_priority_counts').select('status, priority, total'),
    client.from('dashboard_consultation_daily_counts').select('activity_date, total').order('activity_date'),
    client.from('consultation_requests').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    client.from('support_tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'in_progress', 'waiting_customer']),
    client.from('support_tickets')
      .select('id, subject, priority, created_at', { count: 'exact' })
      .is('assigned_to', null)
      .in('status', ['open', 'in_progress', 'waiting_customer'])
      .order('created_at', { ascending: false })
      .limit(5),
    listNotifications(profileId),
    client.from('audit_logs')
      .select('id, action, table_name, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ])
  const projectStatus = resultOrThrow(projects)
  const invoiceStatus = resultOrThrow(invoices)
  const supportStatusPriority = resultOrThrow(ticketCounts)
  const consultationActivity = resultOrThrow(consultationDays)
  const unassignedTicketRows = resultOrThrow(unassignedTickets)
  const auditActivity = resultOrThrow(auditLogs).map(item => ({
    id: `audit-${item.id}`,
    kind: 'audit',
    title: `${item.action === 'INSERT' ? 'Data baru' : item.action === 'DELETE' ? 'Data dihapus' : 'Data diperbarui'} · ${item.table_name}`,
    detail: 'Aktivitas tercatat pada audit log',
    createdAt: item.created_at,
  }))
  const notificationActivity = notifications.notifications.map(item => ({
    id: `notification-${item.id}`,
    kind: 'notification',
    title: item.title,
    detail: item.body,
    createdAt: item.created_at,
  }))

  return {
    projectStatus,
    invoiceStatus,
    supportStatusPriority,
    consultationActivity,
    newConsultationCount: newConsultations.count || 0,
    activeTicketCount: activeTickets.count || 0,
    unassignedTicketCount: unassignedTickets.count || 0,
    unassignedTickets: unassignedTicketRows,
    unreadConsultationCount: notifications.unreadConsultationCount,
    activity: [...auditActivity, ...notificationActivity]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, 8),
  }
}
