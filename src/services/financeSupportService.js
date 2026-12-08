import { supabase } from '../lib/supabase'

const paymentBucket = 'payment-proofs'
const ticketBucket = 'ticket-attachments'
const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const maxFileSize = 10 * 1024 * 1024

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

function validateFiles(files) {
  for (const file of files) {
    if (!allowedTypes.has(file.type)) throw new Error('Lampiran hanya dapat berupa PDF, JPG, atau PNG.')
    if (!file.size || file.size > maxFileSize) throw new Error('Ukuran setiap lampiran maksimal 10 MB.')
  }
}

function safeFileName(name) {
  return name.replace(/[^\w.-]+/g, '_').slice(-120) || 'attachment'
}

async function removeObjects(bucket, paths) {
  if (!paths.length) return
  const { error } = await getClient().storage.from(bucket).remove(paths)
  if (error) console.error(`Gagal membersihkan file yang belum tersimpan di ${bucket}.`, { paths, error })
}

async function uploadTicketFiles(companyId, ticketId, files) {
  validateFiles(files)
  const client = getClient()
  const uploaded = []
  try {
    for (const file of files) {
      const path = `${companyId}/${ticketId}/${crypto.randomUUID()}-${safeFileName(file.name)}`
      const { error } = await client.storage.from(ticketBucket).upload(path, file, {
        contentType: file.type,
        upsert: false,
      })
      if (error) throw error
      uploaded.push({
        file,
        storage_path: path,
        file_name: file.name,
        mime_type: file.type,
        size: file.size,
      })
    }
    return uploaded
  } catch (error) {
    await removeObjects(ticketBucket, uploaded.map(file => file.storage_path))
    throw new Error(`Upload lampiran tiket gagal: ${error.message}`)
  }
}

export async function submitPaymentProof({ invoice, file, method, notes }) {
  if (!file) throw new Error('Pilih file bukti pembayaran terlebih dahulu.')
  validateFiles([file])
  const client = getClient()
  const storagePath = `${invoice.company_id}/${invoice.id}/${crypto.randomUUID()}-${safeFileName(file.name)}`
  const { error: uploadError } = await client.storage.from(paymentBucket).upload(storagePath, file, {
    contentType: file.type,
    upsert: false,
  })
  if (uploadError) throw new Error(`Upload bukti pembayaran gagal: ${uploadError.message}`)

  try {
    const { data, error } = await client.rpc('submit_invoice_payment', {
      target_invoice_id: invoice.id,
      target_method: method,
      target_proof_path: storagePath,
      target_file_name: file.name,
      target_mime_type: file.type,
      target_size: file.size,
      target_notes: notes,
    })
    if (error) throw error
    return data
  } catch (error) {
    await removeObjects(paymentBucket, [storagePath])
    throw new Error(`Bukti terunggah, tetapi pencatatan pembayaran gagal: ${error.message}`)
  }
}

export async function reviewPayment(paymentId, decision, notes = '') {
  const { error } = await getClient().rpc('review_invoice_payment', {
    target_payment_id: paymentId,
    target_decision: decision,
    target_notes: notes,
  })
  if (error) throw error
}

export async function createPaymentProofUrl(path) {
  const { data, error } = await getClient().storage.from(paymentBucket).createSignedUrl(path, 120)
  if (error) throw error
  return data.signedUrl
}

export async function listSupportTickets({ ticketId = '' } = {}) {
  let query = getClient()
    .from('support_tickets')
    .select(`
      id, company_id, created_by, subject, description, category, priority, status,
      assigned_to, resolution, created_at, updated_at, resolved_at,
      company:companies!support_tickets_company_id_fkey(id, name),
      messages:ticket_messages(
        id, ticket_id, sender_id, body, is_internal_note, created_at,
        attachments:ticket_attachments(id, storage_path, file_name, mime_type, size)
      )
    `)
    .order('updated_at', { ascending: false })
  if (ticketId) query = query.eq('id', ticketId)
  const { data, error } = await query
  if (error) throw error
  return (data || []).map(ticket => ({
    ...ticket,
    messages: [...(ticket.messages || [])].sort((a, b) => a.created_at.localeCompare(b.created_at)),
  }))
}

export async function listSupportAssignees() {
  const { data, error } = await getClient().rpc('list_assignable_staff')
  if (error) throw error
  return data || []
}

export async function createSupportTicket({ subject, description, category, priority, companyId, files }) {
  if (files.length > 5) throw new Error('Maksimal lima file untuk satu pengiriman.')
  validateFiles(files)
  const { data, error } = await getClient().rpc('create_support_ticket', {
    target_subject: subject,
    target_description: description,
    target_category: category,
    target_priority: priority,
  })
  if (error) throw error
  const ticketId = data
  if (!files.length) return { ticketId, attachmentError: '' }

  try {
    const uploaded = await uploadTicketFiles(companyId, ticketId, files)
    await replySupportTicket({
      ticketId,
      body: '',
      attachments: uploaded.map(({ storage_path, file_name, mime_type, size }) => ({
        storage_path,
        file_name,
        mime_type,
        size,
      })),
      uploadedPaths: uploaded.map(file => file.storage_path),
    })
    return { ticketId, attachmentError: '' }
  } catch (error) {
    return { ticketId, attachmentError: error.message }
  }
}

export async function replySupportTicket({ ticketId, body, internalNote = false, attachments = [], uploadedPaths = [] }) {
  if (attachments.length > 5) throw new Error('Maksimal lima file untuk satu pengiriman.')
  const { error } = await getClient().rpc('reply_support_ticket', {
    target_ticket_id: ticketId,
    target_body: body,
    target_internal_note: internalNote,
    target_attachments: attachments,
  })
  if (error) {
    await removeObjects(ticketBucket, uploadedPaths)
    throw error
  }
}

export async function sendTicketReply({ ticket, body, internalNote, files }) {
  if (files.length > 5) throw new Error('Maksimal lima file untuk satu pengiriman.')
  validateFiles(files)
  const uploaded = await uploadTicketFiles(ticket.company_id, ticket.id, files)
  await replySupportTicket({
    ticketId: ticket.id,
    body,
    internalNote,
    attachments: uploaded.map(({ storage_path, file_name, mime_type, size }) => ({
      storage_path,
      file_name,
      mime_type,
      size,
    })),
    uploadedPaths: uploaded.map(file => file.storage_path),
  })
}

export async function manageSupportTicket({ ticketId, status, priority, resolution, assignedTo }) {
  const { error } = await getClient().rpc('manage_support_ticket', {
    target_ticket_id: ticketId,
    target_status: status || null,
    target_priority: priority || null,
    target_resolution: resolution ?? null,
    target_assignee_id: assignedTo || null,
  })
  if (error) throw error
}

export async function createTicketAttachmentUrl(path) {
  const { data, error } = await getClient().storage.from(ticketBucket).createSignedUrl(path, 120)
  if (error) throw error
  return data.signedUrl
}
