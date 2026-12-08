import { supabase } from '../lib/supabase'

const attachmentBucket = 'attachments'
const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])
const maxAttachmentSize = 10 * 1024 * 1024

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

export async function listConversations(userId) {
  const client = getClient()
  const { data: conversations, error } = await client
    .from('conversations')
    .select(`
      id, consultation_request_id, company_id, subject, last_message_at, status, assigned_to,
      company:companies!conversations_company_id_fkey(id, name),
      request:consultation_requests!conversations_consultation_request_id_fkey(
        id, created_by, description, category, preferred_schedule, status, priority,
        requester:profiles!consultation_requests_created_by_fkey(id, full_name, email)
      )
    `)
    .order('last_message_at', { ascending: false })
  if (error) throw error
  if (!conversations.length) return []

  const conversationIds = conversations.map(conversation => conversation.id)
  const [{ data: participants, error: participantError }, { data: messages, error: messageError }] = await Promise.all([
    client.from('conversation_participants').select('conversation_id, last_read_at').eq('profile_id', userId).in('conversation_id', conversationIds),
    client.from('messages').select('conversation_id, sender_id, created_at').in('conversation_id', conversationIds),
  ])
  if (participantError) throw participantError
  if (messageError) throw messageError

  const readAt = new Map((participants || []).map(participant => [participant.conversation_id, participant.last_read_at]))
  const unreadCounts = new Map()
  for (const message of messages || []) {
    const lastReadAt = readAt.get(message.conversation_id)
    if (message.sender_id !== userId && (!lastReadAt || message.created_at > lastReadAt)) {
      unreadCounts.set(message.conversation_id, (unreadCounts.get(message.conversation_id) || 0) + 1)
    }
  }
  return conversations.map(conversation => ({
    ...conversation,
    unread_count: unreadCounts.get(conversation.id) || 0,
  }))
}

export async function listAssignableStaff() {
  const { data, error } = await getClient()
    .from('profiles')
    .select('id, full_name, role')
    .eq('is_active', true)
    .neq('role', 'customer')
    .order('full_name')
  if (error) throw error
  return data
}

export async function listMessages(conversationId) {
  const { data, error } = await getClient()
    .from('messages')
    .select(`
      id, conversation_id, sender_id, body, created_at, edited_at,
      sender:profiles!messages_sender_id_fkey(id, full_name, role),
      attachments:message_attachments(id, storage_path, file_name, mime_type, size)
    `)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function submitConsultation({ subject, description, category, preferredSchedule }) {
  const { data, error } = await getClient().rpc('submit_consultation_request', {
    request_subject: subject,
    request_description: description,
    request_category: category,
    request_preferred_schedule: preferredSchedule || null,
  })
  if (error) throw error
  return data[0]
}

export async function joinConversation(conversationId) {
  const { error } = await getClient().rpc('join_conversation', { target_conversation_id: conversationId })
  if (error) throw error
}

export async function markConversationRead(conversationId) {
  const { error } = await getClient().rpc('mark_conversation_read', { target_conversation_id: conversationId })
  if (error) throw error
}

export async function updateConsultationStatus(requestId, status) {
  const { error } = await getClient().rpc('update_consultation_status', {
    target_request_id: requestId,
    next_status: status,
  })
  if (error) throw error
}

export async function assignConsultation(requestId, staffId) {
  const { error } = await getClient().rpc('assign_consultation_request', {
    target_request_id: requestId,
    target_staff_id: staffId,
  })
  if (error) throw error
}

async function removeUploadedFiles(paths) {
  if (!paths.length) return
  const { error } = await getClient().storage.from(attachmentBucket).remove(paths)
  if (error) console.error('Gagal membersihkan lampiran yang belum terhubung:', error)
}

export async function sendMessage({ conversation, senderId, body, files }) {
  const client = getClient()
  const normalizedBody = body.trim()
  if (!normalizedBody && !files.length) throw new Error('Tulis pesan atau lampirkan file terlebih dahulu.')
  for (const file of files) {
    if (!allowedTypes.has(file.type)) throw new Error('Lampiran hanya dapat berupa PDF, JPG, atau PNG.')
    if (!file.size || file.size > maxAttachmentSize) throw new Error('Ukuran setiap lampiran maksimal 10 MB.')
  }

  const uploaded = []
  try {
    try {
      await joinConversation(conversation.id)
    } catch (error) {
      console.error('Gagal menyiapkan participant konsultasi sebelum pengiriman pesan.', {
        step: 'public.join_conversation RPC',
        conversationId: conversation.id,
        error,
      })
      throw new Error(`Pengiriman dihentikan pada public.join_conversation RPC: ${error.message}`)
    }

    for (const file of files) {
      const safeName = file.name.replace(/[^\w.-]+/g, '_').slice(-120) || 'attachment'
      const storagePath = `${conversation.company_id}/${conversation.id}/${crypto.randomUUID()}-${safeName}`
      try {
        const { error } = await client.storage.from(attachmentBucket).upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        })
        if (error) throw error
      } catch (error) {
        console.error('Gagal mengunggah lampiran ke storage.objects.', {
          step: 'storage.objects INSERT',
          storagePath,
          error,
        })
        throw new Error(`Upload lampiran gagal pada storage.objects INSERT (${file.name}): ${error.message}`)
      }
      uploaded.push({ file, storagePath })
    }

    let message
    try {
      const { data, error } = await client
        .from('messages')
        .insert({
          conversation_id: conversation.id,
          sender_id: senderId,
          body: normalizedBody || `Lampiran: ${files.map(file => file.name).join(', ')}`,
        })
        .select('id')
        .single()
      if (error) throw error
      message = data
    } catch (error) {
      console.error('Gagal menyimpan pesan ke public.messages.', {
        step: 'public.messages INSERT',
        conversationId: conversation.id,
        error,
      })
      throw new Error(`Pesan gagal disimpan pada public.messages INSERT: ${error.message}`)
    }

    if (uploaded.length) {
      const { error: attachmentError } = await client.from('message_attachments').insert(uploaded.map(({ file, storagePath }) => ({
        message_id: message.id,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type,
        size: file.size,
      })))
      if (attachmentError) {
        console.error('Pesan terkirim, tetapi metadata lampiran gagal disimpan.', {
          step: 'public.message_attachments INSERT',
          messageId: message.id,
          storagePaths: uploaded.map(item => item.storagePath),
          error: attachmentError,
        })
        throw new Error(`Pesan sudah terkirim, tetapi metadata lampiran gagal disimpan: ${attachmentError.message}`)
      }
    }
    return message
  } catch (error) {
    await removeUploadedFiles(uploaded.map(item => item.storagePath))
    throw error
  }
}

export async function createAttachmentUrl(storagePath) {
  const { data, error } = await getClient().storage.from(attachmentBucket).createSignedUrl(storagePath, 120)
  if (error) throw error
  return data.signedUrl
}

export async function listNotifications(profileId) {
  const client = getClient()
  const [notifications, unreadCount, unreadConsultationCount] = await Promise.all([
    client.from('notifications')
      .select('id, type, title, body, link, is_read, created_at')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false })
      .limit(20),
    client.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('profile_id', profileId)
      .eq('is_read', false),
    client.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('profile_id', profileId)
      .eq('type', 'consultation_request')
      .eq('is_read', false),
  ])
  if (notifications.error) throw notifications.error
  if (unreadCount.error) throw unreadCount.error
  if (unreadConsultationCount.error) throw unreadConsultationCount.error
  return {
    notifications: notifications.data,
    unreadCount: unreadCount.count || 0,
    unreadConsultationCount: unreadConsultationCount.count || 0,
  }
}

export async function markNotificationRead(notificationId) {
  const { error } = await getClient()
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
  if (error) throw error
}

export async function markAllNotificationsRead(profileId) {
  const { error } = await getClient()
    .from('notifications')
    .update({ is_read: true })
    .eq('profile_id', profileId)
    .eq('is_read', false)
  if (error) throw error
}
