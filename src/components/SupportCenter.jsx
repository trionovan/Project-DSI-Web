import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, MessageCircle, Paperclip, Plus, Search, Send, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { portalPagePath } from '../utils/portalRoutes'
import { formatDateForLanguage, translateCurrent, useI18n } from '../i18n.jsx'
import { EmptyState, FilterBar, FormField, Skeleton, StatusBadge } from './PortalUI'
import {
  createSupportTicket,
  createTicketAttachmentUrl,
  listSupportAssignees,
  listSupportTickets,
  manageSupportTicket,
  sendTicketReply,
} from '../services/financeSupportService'

const ticketStatuses = [
  ['open', 'Baru'],
  ['in_progress', 'Sedang ditangani'],
  ['waiting_customer', 'Menunggu pelanggan'],
  ['resolved', 'Selesai'],
  ['closed', 'Ditutup'],
]

const priorities = [
  ['low', 'Rendah'],
  ['normal', 'Normal'],
  ['high', 'Tinggi'],
  ['urgent', 'Urgent'],
]

function statusLabel(status) {
  return translateCurrent(Object.fromEntries(ticketStatuses.map(([value, label]) => [value, label]))[status] || status)
}

function priorityLabel(priority) {
  return translateCurrent(Object.fromEntries(priorities.map(([value, label]) => [value, label]))[priority] || priority)
}

function formatTicketDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : formatDateForLanguage(date)
}

function SupportCenter({ profile, role, companyId, selectedTicketId = '', startCreating = false, onNavigate }) {
  const { t } = useI18n()
  const customer = role === 'customer'
  const isAdmin = role === 'admin' || role === 'super_admin'
  const canCreate = customer
  const [tickets, setTickets] = useState([])
  const [assignees, setAssignees] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(startCreating)
  const [mobileView, setMobileView] = useState(selectedTicketId || startCreating ? 'detail' : 'list')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState([])
  const messageInputRef = useRef(null)
  const messageListRef = useRef(null)
  const sendingRef = useRef(false)
  const [internalNote, setInternalNote] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [statusEdit, setStatusEdit] = useState(null)
  const [ticketQuery, setTicketQuery] = useState('')
  const [ticketStatus, setTicketStatus] = useState('all')
  const [ticketSort, setTicketSort] = useState('newest')
  const selected = useMemo(
    () => tickets.find(ticket => ticket.id === selectedTicketId) || null,
    [tickets, selectedTicketId],
  )
  const selectedVersion = selected ? `${selected.id}:${selected.updated_at}:${selected.status}` : ''
  const editStatus = statusEdit?.version === selectedVersion ? statusEdit.value : selected?.status || ''
  const visibleTickets = useMemo(() => {
    const normalizedQuery = ticketQuery.trim().toLocaleLowerCase('id')
    return tickets
      .filter(ticket => ticketStatus === 'all' || ticket.status === ticketStatus)
      .filter(ticket => !normalizedQuery || `${ticket.subject} ${ticket.category}`.toLocaleLowerCase('id').includes(normalizedQuery))
      .sort((left, right) => {
        const comparison = new Date(left.updated_at).getTime() - new Date(right.updated_at).getTime()
        return ticketSort === 'oldest' ? comparison : -comparison
      })
  }, [ticketQuery, ticketSort, ticketStatus, tickets])

  const refresh = useCallback(async () => {
    const [ticketRows, staffRows] = await Promise.all([
      listSupportTickets(),
      isAdmin ? listSupportAssignees() : Promise.resolve([]),
    ])
    setTickets(ticketRows)
    setAssignees(staffRows)
    return ticketRows
  }, [isAdmin])

  const retryLoad = async () => {
    setLoading(true)
    setError('')
    try {
      await refresh()
    } catch (loadError) {
      setError(loadError?.message || t('Tiket support gagal dimuat.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [ticketRows, staffRows] = await Promise.all([
          listSupportTickets(),
          isAdmin ? listSupportAssignees() : Promise.resolve([]),
        ])
        if (!active) return
        setTickets(ticketRows)
        setAssignees(staffRows)
      } catch (loadError) {
        if (active) setError(loadError?.message || t('Tiket support gagal dimuat.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [isAdmin, t])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel(`support-tickets:${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => {
        void refresh().catch(loadError => setError(loadError?.message || t('Pembaruan tiket gagal dimuat.')))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages' }, payload => {
        if (!selectedTicketId || payload.new.ticket_id === selectedTicketId) {
          void refresh().catch(loadError => setError(loadError?.message || t('Pesan terbaru gagal dimuat.')))
        }
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError(t('Koneksi realtime tiket terputus. Muat ulang halaman untuk mencoba kembali.'))
        }
      })
    return () => { void supabase.removeChannel(channel) }
  }, [profile.id, refresh, selectedTicketId, t])

  const openTicket = ticket => {
    setMobileView('detail')
    setCreating(false)
    onNavigate(`${portalPagePath(role, 'Support')}?ticket=${encodeURIComponent(ticket.id)}`)
  }

  const returnToInbox = () => {
    setMobileView('list')
    setCreating(false)
    onNavigate(portalPagePath(role, 'Support'))
  }

  const createTicket = async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotice('')
    let result
    try {
      result = await createSupportTicket({
        subject: String(form.get('subject') || ''),
        description: String(form.get('description') || ''),
        category: String(form.get('category') || ''),
        priority: String(form.get('priority') || 'normal'),
        companyId,
        files,
      })
    } catch (createError) {
      setError(createError?.message || t('Tiket gagal dibuat.'))
      setBusy(false)
      return
    }
    setFiles([])
    setCreating(false)
    openTicket({ id: result.ticketId })
    let refreshMessage = ''
    try {
      await refresh()
    } catch (loadError) {
      refreshMessage = ` ${t('Daftar tiket gagal diperbarui:')} ${loadError?.message || t('muat ulang halaman.')}`
    } finally {
      setBusy(false)
    }
    setNotice(`${result.attachmentError
      ? t('Tiket dibuat, tetapi lampiran gagal dikirim: {error}', { error: result.attachmentError })
      : t('Tiket support berhasil dibuat.')}${refreshMessage}`)
  }

  const sendReply = async event => {
    event.preventDefault()
    if (!selected || !body.trim() || sendingRef.current) return
    sendingRef.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await sendTicketReply({ ticket: selected, body, internalNote, files })
    } catch {
      setError(t('Pesan gagal dikirim. Periksa koneksi lalu coba lagi.'))
      sendingRef.current = false
      setBusy(false)
      return
    }
    setBody('')
    setFiles([])
    setInternalNote(false)
    setNotice(t('Pesan terkirim'))
    try {
      await refresh()
    } catch {
      setError(t('Pesan terkirim, tetapi percakapan gagal diperbarui.'))
    } finally {
      sendingRef.current = false
      setBusy(false)
    }
    requestAnimationFrame(() => {
      const messageList = messageListRef.current
      messageList?.scrollTo({ top: messageList.scrollHeight, behavior: 'smooth' })
      messageInputRef.current?.focus()
    })
  }

  const handleMessageKeyDown = event => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (body.trim() && !busy) void sendReply(event)
  }

  const updateTicket = async event => {
    event.preventDefault()
    if (!selected) return
    const form = new FormData(event.currentTarget)
    const status = String(form.get('status') || selected.status)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await manageSupportTicket({
        ticketId: selected.id,
        status,
        priority: String(form.get('priority') || selected.priority),
        resolution: ['resolved', 'closed'].includes(status) ? String(form.get('resolution') || '') : '',
        assignedTo: isAdmin ? String(form.get('assigned_to') || '') : '',
      })
    } catch (updateError) {
      setError(updateError?.message || t('Pembaruan tiket gagal.'))
      setBusy(false)
      return
    }
    try {
      await refresh()
      setNotice(t('Tiket berhasil diperbarui.'))
    } catch (loadError) {
      setError(t('Tiket berhasil diperbarui, tetapi daftar gagal dimuat ulang: {error}', { error: loadError?.message || t('coba muat ulang halaman.') }))
    } finally {
      setBusy(false)
    }
  }

  const downloadAttachment = async attachment => {
    setError('')
    const popup = window.open('about:blank', '_blank')
    if (!popup) {
      setError(t('Izinkan pop-up untuk mengunduh lampiran tiket.'))
      return
    }
    popup.opener = null
    try {
      const url = await createTicketAttachmentUrl(attachment.storage_path)
      popup.location.href = url
    } catch (downloadError) {
      popup.close()
      setError(downloadError?.message || t('Lampiran gagal dibuka.'))
    }
  }

  const canManage = Boolean(selected && (
    isAdmin
    || (role === 'technical_support' && selected.assigned_to === profile.id)
  ))

  const activeMobileView = selectedTicketId || creating ? 'detail' : mobileView
  const displayError = /failed to fetch|networkerror|network request failed/i.test(error)
    ? t('Gagal memuat data. Periksa koneksi lalu coba lagi.')
    : error

  return <section className={`support-center mobile-${activeMobileView} ${creating ? 'creating' : ''}`} aria-label={t('Tiket support')}>
    {error && <div className="support-retry" role="alert"><span>{displayError}</span><button className="table-action" onClick={() => void retryLoad()}>{t('Muat ulang')}</button></div>}
    <aside className="support-inbox panel">
      <header><div><span>{customer ? t('RIWAYAT DUKUNGAN') : t('SUPPORT & SLA')}</span><h2>{customer ? t('Tiket saya') : t('Tiket ditugaskan')}</h2></div>{canCreate && <button className="primary-button" onClick={() => { setCreating(true); setMobileView('detail'); onNavigate(portalPagePath(role, 'Support')) }}><Plus size={14} />{t('Buat tiket')}</button>}</header>
      {!!tickets.length && <FilterBar
        query={ticketQuery}
        onQueryChange={setTicketQuery}
        searchPlaceholder={t('Cari tiket...')}
        status={ticketStatus}
        onStatusChange={setTicketStatus}
        statuses={ticketStatuses.map(([value, label]) => ({ value, label: t(label) }))}
        sortOrder={ticketSort}
        onSortChange={setTicketSort}
        sortOptions={[{ value: 'newest', label: t('Pembaruan terbaru') }, { value: 'oldest', label: t('Pembaruan terlama') }]}
        variant="stacked"
      />}
      {loading && <Skeleton rows={4} label={t('Memuat tiket...')} />}
      {!loading && !tickets.length && <EmptyState icon={MessageCircle} title={customer ? t('Belum ada tiket support.') : t('Tidak ada tiket yang dapat diakses akun ini.')} description={customer ? t('Jika mengalami kendala, buat tiket agar tim kami dapat membantu.') : ''} action={canCreate && <button className="primary-button" onClick={() => { setCreating(true); setMobileView('detail'); onNavigate(portalPagePath(role, 'Support')) }}><Plus size={14} />{t('Buat tiket')}</button>} />}
      {!loading && tickets.length > 0 && !visibleTickets.length && <EmptyState icon={Search} title={t('Tiket tidak ditemukan')} description={t('Ubah kata pencarian atau filter status.')} />}
      <div className="support-ticket-list">{visibleTickets.map(ticket => <button key={ticket.id} className={`support-ticket-item ${selectedTicketId === ticket.id ? 'active' : ''}`} onClick={() => openTicket(ticket)}>
        <span>{ticket.company?.name || t('Perusahaan')} · {t(ticket.category)}</span>
        <strong>{ticket.subject}</strong>
        <small>{formatTicketDate(ticket.updated_at)}</small>
        <StatusBadge status={ticket.status} label={statusLabel(ticket.status)} />
      </button>)}</div>
    </aside>

    <div className="support-thread panel">
      <button className="mobile-chat-back" type="button" onClick={returnToInbox}><ArrowLeft size={16} />{t('Kembali ke daftar')}</button>
      {creating && customer && <div className="support-create">
        <header><div><span>{t('PERMINTAAN BARU')}</span><h2>{t('Buat tiket support')}</h2></div><button onClick={returnToInbox} aria-label={t('Tutup form')}><X size={17} /></button></header>
        <form onSubmit={createTicket}>
          <FormField label={t('Subjek')}><input name="subject" required maxLength="200" autoFocus /></FormField>
          <div className="form-row"><FormField label={t('Kategori')}><select name="category"><option>{t('Warehouse')}</option><option>{t('Reports')}</option><option>{t('Production')}</option><option>{t('Customs')}</option><option>{t('Other')}</option></select></FormField><FormField label={t('Prioritas')}><select name="priority"><option value="normal">{t('Normal')}</option><option value="high">{t('Tinggi')}</option><option value="urgent">{t('Urgent')}</option><option value="low">{t('Rendah')}</option></select></FormField></div>
          <FormField label={t('Deskripsi')}><textarea name="description" rows="5" required maxLength="10000" /></FormField>
          <FormField label={t('Lampiran (PDF/JPG/PNG, maks. 10 MB per file)')}><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} /></FormField>
          {files.length > 0 && <small className="support-selected-files">{files.map(file => file.name).join(', ')}</small>}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? t('Mengirim...') : t('Kirim tiket')}</button>
        </form>
      </div>}
      {!creating && !selected && <div className="support-empty"><MessageCircle size={27} /><strong>{selectedTicketId ? t('Tiket tidak tersedia') : t('Pilih tiket untuk melihat detail')}</strong><span>{t('Detail, riwayat, dan balasan tiket akan tampil di sini.')}</span></div>}
      {!creating && selected && <>
        <header className="support-ticket-header"><div><span>{selected.company?.name || t('Perusahaan')} · {t(selected.category)}</span><h2>{selected.subject}</h2><small>{t('Dibuat')} {formatTicketDate(selected.created_at)} · {t('prioritas')} {priorityLabel(selected.priority)}</small></div><StatusBadge status={selected.status} label={statusLabel(selected.status)} /></header>
        <div className="support-ticket-description"><strong>{t('Deskripsi awal')}</strong><p>{selected.description}</p></div>
        {canManage && <form key={selectedVersion} className="support-ticket-controls" onSubmit={updateTicket}>
          <label>{t('Status')}<select name="status" value={editStatus} onChange={event => setStatusEdit({ version: selectedVersion, value: event.target.value })}>{ticketStatuses.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
          <label>{t('Prioritas')}<select name="priority" defaultValue={selected.priority}>{priorities.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
          {isAdmin && <label>{t('Ditugaskan ke')}<select name="assigned_to" defaultValue={selected.assigned_to || ''}>{!selected.assigned_to && <option value="">{t('Belum ditugaskan')}</option>}{assignees.map(person => <option key={person.id} value={person.id}>{person.full_name} · {t(person.role.replaceAll('_', ' '))}</option>)}</select></label>}
          {['resolved', 'closed'].includes(editStatus) && <label className="support-resolution">{t('Resolusi')}<textarea name="resolution" rows="2" defaultValue={selected.resolution || ''} maxLength="3000" /></label>}
          <button type="submit" className="table-action" disabled={busy}>{busy ? t('Menyimpan...') : t('Simpan perubahan')}</button>
        </form>}
        {selected.resolution && <div className="support-resolution-view"><strong>{t('Resolusi')}</strong><p>{selected.resolution}</p></div>}
        <div className="support-messages" aria-live="polite" ref={messageListRef}>
          {(selected.messages || []).map(message => <article key={message.id} className={`support-message ${message.sender_id === profile.id ? 'own' : ''} ${message.is_internal_note ? 'internal' : ''}`}>
            <header><strong>{message.is_internal_note ? t('Catatan internal') : message.sender_id === profile.id ? t('Anda') : customer ? t('Tim Support') : t('Pelanggan')}</strong><time>{formatTicketDate(message.created_at)}</time></header>
            <p>{message.body}</p>
            {!!message.attachments?.length && <div className="support-attachments">{message.attachments.map(attachment => <button key={attachment.id} onClick={() => void downloadAttachment(attachment)}><Download size={14} />{attachment.file_name}</button>)}</div>}
          </article>)}
          {!selected.messages?.length && <p className="support-state">{t('Belum ada balasan.')}</p>}
        </div>
        {(selected.status !== 'closed' && (customer ? !['resolved', 'closed'].includes(selected.status) : canManage)) && <form className="support-composer" onSubmit={sendReply}>
          <textarea ref={messageInputRef} value={body} onChange={event => setBody(event.target.value)} onKeyDown={handleMessageKeyDown} rows="2" maxLength="10000" placeholder={internalNote ? t('Tulis catatan internal...') : t('Tulis balasan...')} aria-label={t('Tulis balasan')} />
          <small className="message-composer-hint">{t('Tekan Enter untuk mengirim, Shift+Enter untuk baris baru')}</small>
          {canManage && <label className="support-internal-toggle"><input type="checkbox" checked={internalNote} onChange={event => setInternalNote(event.target.checked)} />{t('Catatan internal (tidak terlihat customer)')}</label>}
          <div className="support-composer-actions"><label className="attachment-picker"><Paperclip size={15} />{t('Lampirkan file')}<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} /></label>{files.length > 0 && <span>{files.map(file => file.name).join(', ')}</span>}<button type="submit" className="primary-button" disabled={busy || !body.trim()}><Send size={14} />{busy ? t('Mengirim...') : t('Kirim balasan')}</button></div>
        </form>}
      </>}
    </div>
    {notice && <div className="consultation-feedback success" role="status">{notice}<button onClick={() => setNotice('')} aria-label={t('Tutup')}><X size={14} /></button></div>}
  </section>
}

export default SupportCenter
