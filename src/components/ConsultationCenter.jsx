import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Bell, Download, MessageCircle, Paperclip, Search, Send, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  assignConsultation,
  createAttachmentUrl,
  joinConversation,
  listAssignableStaff,
  listConversations,
  listMessages,
  listNotifications,
  markAllNotificationsRead,
  markConversationRead,
  markNotificationRead,
  sendMessage,
  submitConsultation,
  updateConsultationStatus,
} from '../services/messagingService'
import { portalPagePath } from '../utils/portalRoutes'
import { formatDateForLanguage, formatRelativeForLanguage, useI18n } from '../i18n.jsx'
import { EmptyState, FilterBar, FormField, Skeleton, StatusBadge } from './PortalUI'

const statusLabels = {
  new: 'Baru',
  in_progress: 'Sedang ditangani',
  waiting_customer: 'Menunggu pelanggan',
  resolved: 'Selesai',
  closed: 'Ditutup',
}

function formatDate(value) {
  return formatDateForLanguage(value)
}

function formatRelativeTime(value) {
  return formatRelativeForLanguage(value)
}

export function NotificationBell({ profileId, onNavigate, onUnreadConsultationChange }) {
  const { t } = useI18n()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadConsultations, setUnreadConsultations] = useState(0)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)

  const applyNotifications = useCallback(result => {
    setNotifications(result.notifications)
    setUnreadCount(result.unreadCount)
    setUnreadConsultations(result.unreadConsultationCount)
    onUnreadConsultationChange?.(result.unreadConsultationCount)
    setError('')
  }, [onUnreadConsultationChange])

  const refresh = useCallback(async () => {
    try {
      const result = await listNotifications(profileId)
      applyNotifications(result)
    } catch (loadError) {
      setError(loadError.message)
    }
  }, [applyNotifications, profileId])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const result = await listNotifications(profileId)
        if (active) applyNotifications(result)
      } catch (loadError) {
        if (active) setError(loadError.message)
      }
    }
    void load()
    return () => { active = false }
  }, [applyNotifications, profileId])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel(`notifications:${profileId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `profile_id=eq.${profileId}`,
      }, () => { void refresh() })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(t('Notifikasi realtime terputus. Muat ulang notifikasi untuk mencoba lagi.'))
        }
      })
    return () => { void supabase.removeChannel(channel) }
  }, [profileId, refresh, t])

  const openNotification = async notification => {
    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.id)
        setNotifications(current => current.map(item => item.id === notification.id ? { ...item, is_read: true } : item))
        setUnreadCount(count => Math.max(0, count - 1))
        if (notification.type === 'consultation_request') {
          setUnreadConsultations(count => Math.max(0, count - 1))
        }
      } catch (updateError) {
        setError(updateError.message)
        return
      }
    }
    setOpen(false)
    onNavigate(notification.link)
  }

  const markAllRead = async () => {
    setMarkingAll(true)
    setError('')
    try {
      await markAllNotificationsRead(profileId)
      setNotifications(current => current.map(notification => ({ ...notification, is_read: true })))
      setUnreadCount(0)
      setUnreadConsultations(0)
      onUnreadConsultationChange?.(0)
    } catch (updateError) {
      setError(updateError.message)
    } finally {
      setMarkingAll(false)
    }
  }

  return <div className="notification-menu">
    <button className="notification-trigger" aria-label={t('Notifikasi, {count} belum dibaca', { count: unreadCount })} aria-expanded={open} onClick={() => setOpen(current => !current)}>
      <Bell size={18} />{unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section className="notification-popover" aria-label={t('Notifikasi')}>
      <header><div><strong>{t('Notifikasi')}</strong>{unreadCount > 0 && <button className="notification-mark-all" onClick={() => void markAllRead()} disabled={markingAll}>{markingAll ? t('Menyimpan...') : t('Tandai semua dibaca')}</button>}</div><button onClick={() => setOpen(false)} aria-label={t('Tutup notifikasi')}><X size={15} /></button></header>
      {error && <p className="notification-error" role="alert">{error}</p>}
      {!notifications.length && !error && <p className="notification-empty">{t('Belum ada notifikasi.')}</p>}
      <div>{notifications.map(notification => <button key={notification.id} className={`notification-item ${notification.is_read ? '' : 'unread'}`} onClick={() => void openNotification(notification)}>
        <span className="notification-item-icon"><MessageCircle size={16} /></span>
        <span className="notification-item-copy"><strong>{t(notification.title)}</strong><small>{notification.body}</small></span>
        <time>{formatRelativeTime(notification.created_at)}</time>
        {!notification.is_read && <i aria-label={t('Belum dibaca')} />}
      </button>)}</div>
    </section>}
    <span className="sr-only" aria-live="polite">{t('{count} permintaan konsultasi belum dibaca', { count: unreadConsultations })}</span>
  </div>
}

export default function ConsultationCenter({ profile, role, search = '', conversationId = '', onNavigate }) {
  const { t } = useI18n()
  const customer = role === 'customer'
  const isAdmin = role === 'admin' || role === 'super_admin'
  const initialParams = useMemo(() => new URLSearchParams(search), [search])
  const initialConversationId = conversationId || initialParams.get('conversation')
  const initialRequestId = initialParams.get('request')
  const [conversations, setConversations] = useState([])
  const [staff, setStaff] = useState([])
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedConversationId, setLoadedConversationId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [creating, setCreating] = useState(initialParams.get('new') === 'consultation')
  const [mobileView, setMobileView] = useState(initialConversationId || initialRequestId ? 'detail' : 'list')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState([])
  const messageInputRef = useRef(null)
  const messageListRef = useRef(null)
  const sendingRef = useRef(false)
  const [conversationQuery, setConversationQuery] = useState('')
  const [conversationStatus, setConversationStatus] = useState('all')
  const [conversationSort, setConversationSort] = useState('newest')
  const selected = useMemo(() => conversations.find(conversation =>
    conversation.id === initialConversationId
    || conversation.consultation_request_id === initialConversationId
    || conversation.consultation_request_id === initialRequestId,
  ), [conversations, initialConversationId, initialRequestId])
  const selectedId = selected?.id || ''
  const messagesLoading = Boolean(selectedId && loadedConversationId !== selectedId)
  const newRequestsCount = useMemo(() => conversations.filter(conversation => conversation.request?.status === 'new').length, [conversations])
  const visibleConversations = useMemo(() => {
    const normalizedQuery = conversationQuery.trim().toLocaleLowerCase('id')
    return conversations
      .filter(conversation => conversationStatus === 'all' || (conversation.request?.status || 'message') === conversationStatus)
      .filter(conversation => !normalizedQuery || `${conversation.subject} ${conversation.company?.name || ''} ${conversation.request?.requester?.full_name || ''}`.toLocaleLowerCase('id').includes(normalizedQuery))
      .sort((left, right) => {
        const comparison = new Date(left.last_message_at || left.created_at || 0).getTime() - new Date(right.last_message_at || right.created_at || 0).getTime()
        return conversationSort === 'oldest' ? comparison : -comparison
      })
  }, [conversationQuery, conversationSort, conversationStatus, conversations])

  const refreshConversations = useCallback(async () => {
    const result = await listConversations(profile.id)
    setConversations(result)
    return result
  }, [profile.id])

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [, staffList] = await Promise.all([
          refreshConversations(),
          isAdmin ? listAssignableStaff() : Promise.resolve([]),
        ])
        if (!active) return
        setStaff(staffList)
      } catch (loadError) {
        if (active) setError(loadError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [isAdmin, refreshConversations])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel(`consultation-inbox:${profile.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'conversations',
      }, () => {
        void refreshConversations().catch(loadError => setError(loadError.message))
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'consultation_requests',
      }, () => {
        void refreshConversations().catch(loadError => setError(loadError.message))
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(t('Koneksi realtime inbox terputus. Muat ulang halaman untuk mencoba lagi.'))
        }
      })
    return () => { void supabase.removeChannel(channel) }
  }, [profile.id, refreshConversations, t])

  const openConversation = async conversation => {
    setMobileView('detail')
    setError('')
    setMessages([])
    setLoadedConversationId('')
    try {
      await joinConversation(conversation.id)
      await markConversationRead(conversation.id)
      onNavigate?.(portalPagePath(role, 'Konsultasi', conversation.id))
      const updated = await refreshConversations()
      const refreshed = updated.find(item => item.id === conversation.id)
      if (refreshed) setConversations(updated)
    } catch (openError) {
      setError(openError.message)
    }
  }

  const returnToInbox = () => {
    setMobileView('list')
    setCreating(false)
    onNavigate?.(portalPagePath(role, 'Konsultasi'))
  }

  const refreshMessages = useCallback(async conversationId => {
    const result = await listMessages(conversationId)
    setMessages(result)
    await markConversationRead(conversationId)
    setLoadedConversationId(conversationId)
  }, [])

  useEffect(() => {
    if (!selectedId) return undefined
    let active = true
    const loadMessages = async () => {
      try {
        const result = await listMessages(selectedId)
        if (!active) return
        setMessages(result)
        await markConversationRead(selectedId)
        if (!active) return
        setLoadedConversationId(selectedId)
        await refreshConversations()
      } catch (loadError) {
        if (active) setError(loadError.message)
      }
    }
    void loadMessages()

    if (!supabase) return () => { active = false }
    const channel = supabase
      .channel(`messages:${selectedId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${selectedId}`,
      }, () => {
        void refreshMessages(selectedId).then(refreshConversations).catch(loadError => setError(loadError.message))
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(t('Koneksi realtime percakapan terputus. Coba muat ulang halaman.'))
        }
      })
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [selectedId, refreshMessages, refreshConversations, t])

  const createRequest = async event => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const preferred = formData.get('preferred_schedule')
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const request = await submitConsultation({
        subject: String(formData.get('subject') || ''),
        description: String(formData.get('description') || ''),
        category: String(formData.get('category') || ''),
        preferredSchedule: preferred ? new Date(String(preferred)).toISOString() : null,
      })
      const result = await refreshConversations()
      onNavigate?.(portalPagePath(role, 'Konsultasi', request.conversation_id))
      setCreating(false)
      setNotice(t('Permintaan konsultasi berhasil dikirim.'))
      if (!result.some(item => item.id === request.conversation_id)) {
        setError(t('Permintaan terkirim, tetapi percakapan belum dapat dimuat. Coba muat ulang.'))
      }
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const send = async event => {
    event.preventDefault()
    if (!selected || !body.trim() || sendingRef.current) return
    sendingRef.current = true
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      await sendMessage({ conversation: selected, senderId: profile.id, body, files })
      setBody('')
      setFiles([])
      setNotice(t('Pesan terkirim'))
      try {
        await refreshMessages(selected.id)
        await refreshConversations()
      } catch {
        setError(t('Pesan terkirim, tetapi percakapan gagal diperbarui.'))
      }
      requestAnimationFrame(() => {
        const messageList = messageListRef.current
        messageList?.scrollTo({ top: messageList.scrollHeight, behavior: 'smooth' })
        messageInputRef.current?.focus()
      })
    } catch {
      setError(t('Pesan gagal dikirim. Periksa koneksi lalu coba lagi.'))
    } finally {
      sendingRef.current = false
      setSubmitting(false)
    }
  }

  const handleMessageKeyDown = event => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (body.trim() && !submitting) void send(event)
  }

  const changeStatus = async status => {
    if (!selected?.consultation_request_id) return
    setError('')
    try {
      await updateConsultationStatus(selected.consultation_request_id, status)
      await refreshConversations()
    } catch (statusError) {
      setError(statusError.message)
    }
  }

  const changeAssignee = async staffId => {
    if (!selected?.consultation_request_id) return
    setError('')
    try {
      await assignConsultation(selected.consultation_request_id, staffId)
      await refreshConversations()
    } catch (assignmentError) {
      setError(assignmentError.message)
    }
  }

  const downloadAttachment = async attachment => {
    setError('')
    try {
      const url = await createAttachmentUrl(attachment.storage_path)
      const link = document.createElement('a')
      link.href = url
      link.download = attachment.file_name
      link.rel = 'noopener noreferrer'
      link.click()
    } catch (downloadError) {
      setError(downloadError.message)
    }
  }

  const activeMobileView = initialConversationId || initialRequestId ? 'detail' : mobileView

  const currentMobileView = creating ? 'detail' : activeMobileView
  const displayError = /failed to fetch|networkerror|network request failed/i.test(error)
    ? t('Gagal memuat data. Periksa koneksi lalu coba lagi.')
    : error

  return <section className={`consultation-center mobile-${currentMobileView} ${creating ? 'creating' : ''}`} aria-label={t('Konsultasi dan pesan')}>
    <aside className="consultation-inbox">
      <header><div><span>{customer ? t('RIWAYAT KONSULTASI') : t('INBOX PELANGGAN')}</span><h2>{customer ? t('Percakapan') : t('Permintaan & pesan')}</h2></div>{customer && <button className="primary-button" onClick={() => { setCreating(true); setMobileView('detail'); onNavigate?.(portalPagePath(role, 'Konsultasi')) }}>{t('Ajukan konsultasi')}</button>}</header>
      {!!conversations.length && <FilterBar
        query={conversationQuery}
        onQueryChange={setConversationQuery}
        searchPlaceholder={t('Cari percakapan...')}
        status={conversationStatus}
        onStatusChange={setConversationStatus}
        statuses={[...Object.entries(statusLabels).map(([value, label]) => ({ value, label: t(label) })), { value: 'message', label: t('Pesan') }]}
        sortOrder={conversationSort}
        onSortChange={setConversationSort}
        sortOptions={[{ value: 'newest', label: t('Terbaru') }, { value: 'oldest', label: t('Terlama') }]}
        variant="stacked"
      />}
      {loading && <Skeleton rows={4} label={t('Memuat percakapan...')} />}
      {!loading && !conversations.length && <EmptyState icon={MessageCircle} title={customer ? t('Belum ada konsultasi.') : t('Belum ada permintaan atau percakapan yang dapat diakses.')} description={customer ? t('Ajukan konsultasi untuk menghubungi tim kami dan lanjutkan percakapan di sini.') : ''} action={customer && <button className="primary-button" onClick={() => { setCreating(true); setMobileView('detail'); onNavigate?.(`${portalPagePath(role, 'Konsultasi')}?new=consultation`) }}>{t('Ajukan konsultasi')}</button>} />}
      {!loading && conversations.length > 0 && !visibleConversations.length && <EmptyState icon={Search} title={t('Percakapan tidak ditemukan')} description={t('Ubah kata pencarian atau filter status.')} />}
      {!customer && isAdmin && newRequestsCount > 0 && <small className="consultation-unread-summary">{t('{count} permintaan baru belum dibaca', { count: newRequestsCount })}</small>}
      <div className="consultation-list">{visibleConversations.map(conversation => <button key={conversation.id} className={`consultation-list-item ${selectedId === conversation.id ? 'active' : ''}`} onClick={() => void openConversation(conversation)}>
        <span className="consultation-item-heading">
          <span className="consultation-company">{conversation.company?.name || t('Perusahaan')}</span>
          {conversation.last_message_at && <time dateTime={conversation.last_message_at}>{formatRelativeTime(conversation.last_message_at)}</time>}
        </span>
        <strong>{conversation.subject}</strong>
        <span className="consultation-item-meta">
          <small>{conversation.request?.requester?.full_name || t('Anggota percakapan')}</small>
          <StatusBadge status={conversation.request?.status || 'in_progress'} label={t(statusLabels[conversation.request?.status] || 'Pesan')} />
          {conversation.unread_count > 0 && <b className="consultation-unread">{conversation.unread_count}</b>}
        </span>
      </button>)}</div>
    </aside>

    <div className="consultation-thread">
      <button className="mobile-chat-back" type="button" onClick={returnToInbox}><ArrowLeft size={16} />{t('Kembali ke daftar')}</button>
      {creating && customer && <div className="consultation-form-panel">
        <header><div><span>{t('PERMINTAAN BARU')}</span><h2>{t('Jadwalkan konsultasi')}</h2></div><button onClick={returnToInbox} aria-label={t('Tutup formulir')}><X size={18} /></button></header>
        <form onSubmit={createRequest}>
          <FormField label={t('Subjek')}><input name="subject" required maxLength="200" placeholder={t('Contoh: Implementasi modul warehouse')} /></FormField>
          <FormField label={t('Kategori')}><select name="category" required defaultValue="Implementasi"><option>{t('Implementasi')}</option><option>{t('Produk')}</option><option>{t('Teknis')}</option><option>{t('Billing')}</option><option>{t('Lainnya')}</option></select></FormField>
          <FormField label={t('Jadwal yang diinginkan (opsional)')}><input name="preferred_schedule" type="datetime-local" /></FormField>
          <FormField label={t('Detail kebutuhan')}><textarea name="description" rows="5" required maxLength="10000" placeholder={t('Ceritakan kebutuhan atau pertanyaan Anda')} /></FormField>
          <button className="primary-button" type="submit" disabled={submitting}>{submitting ? t('Mengirim...') : t('Kirim permintaan')}</button>
        </form>
      </div>}
      {!creating && !selected && <div className="consultation-empty"><MessageCircle size={28} /><strong>{customer ? t('Pilih percakapan atau ajukan konsultasi') : t('Pilih permintaan dari inbox')}</strong><span>{t('Riwayat pesan dan pembaruan status akan tampil di sini.')}</span></div>}
      {!creating && selected && <>
        <header className="consultation-thread-header"><div><span>{selected.company?.name || t('Perusahaan')}</span><h2>{selected.subject}</h2><small>{selected.request?.requester?.full_name || ''}{selected.request?.category ? ` · ${t(selected.request.category)}` : ''}</small></div>
          {selected.request && <div className="consultation-controls">
            {!customer && <select aria-label={t('Status konsultasi')} value={selected.request.status} onChange={event => void changeStatus(event.target.value)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>}
            {isAdmin && <select aria-label={t('Petugas ditugaskan')} value={selected.assigned_to} onChange={event => void changeAssignee(event.target.value)}>{staff.map(member => <option key={member.id} value={member.id}>{member.full_name} · {t(member.role.replaceAll('_', ' '))}</option>)}</select>}
          </div>}
        </header>
        {selected.request && <div className="consultation-request-details"><p>{selected.request.description}</p><small>{selected.request.preferred_schedule ? t('Jadwal diminta: {date}', { date: formatDate(selected.request.preferred_schedule) }) : t('Tidak ada jadwal khusus')} · {t('Prioritas')} {t(selected.request.priority)}</small></div>}
        <div className="consultation-messages" aria-live="polite" ref={messageListRef}>
          {messagesLoading && <p className="consultation-state">{t('Memuat pesan...')}</p>}
          {!messagesLoading && !messages.length && <p className="consultation-state">{t('Belum ada pesan di percakapan ini.')}</p>}
          {messages.map(message => <article key={message.id} className={`message-bubble ${message.sender_id === profile.id ? 'own' : ''}`}>
            <header><strong>{message.sender?.full_name || (message.sender_id === profile.id ? profile.full_name : t('Anggota percakapan'))}</strong><time>{formatDate(message.created_at)}</time></header>
            <p>{message.body}</p>
            {!!message.attachments?.length && <div className="message-attachments">{message.attachments.map(attachment => <button key={attachment.id} onClick={() => void downloadAttachment(attachment)}><Download size={14} />{attachment.file_name} <small>{Math.ceil(attachment.size / 1024)} KB</small></button>)}</div>}
          </article>)}
        </div>
        <form className="message-composer" onSubmit={send}>
          <textarea ref={messageInputRef} value={body} onChange={event => setBody(event.target.value)} onKeyDown={handleMessageKeyDown} rows="2" maxLength="10000" placeholder={t('Tulis balasan...')} aria-label={t('Tulis balasan')} />
          <small className="message-composer-hint">{t('Tekan Enter untuk mengirim, Shift+Enter untuk baris baru')}</small>
          <div className="message-composer-actions"><label className="attachment-picker"><Paperclip size={16} />{t('Lampirkan file')}<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} /></label>{files.length > 0 && <span>{files.map(file => file.name).join(', ')}</span>}<button className="primary-button" type="submit" disabled={submitting || !body.trim()}><Send size={15} />{submitting ? t('Mengirim...') : t('Kirim')}</button></div>
        </form>
      </>}
    </div>
    {error && <div className="consultation-feedback error" role="alert">{displayError}<button onClick={() => setError('')} aria-label={t('Tutup')}><X size={14} /></button></div>}
    {notice && <div className={`consultation-feedback success ${error ? 'stacked' : ''}`} role="status">{notice}<button onClick={() => setNotice('')} aria-label={t('Tutup')}><X size={14} /></button></div>}
  </section>
}
