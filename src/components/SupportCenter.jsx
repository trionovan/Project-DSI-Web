import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Download, MessageCircle, Paperclip, Plus, Send, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { portalPagePath } from '../utils/portalRoutes'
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
  return Object.fromEntries(ticketStatuses.map(([value, label]) => [value, label]))[status] || status
}

function priorityLabel(priority) {
  return Object.fromEntries(priorities.map(([value, label]) => [value, label]))[priority] || priority
}

function formatTicketDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function SupportCenter({ profile, role, companyId, selectedTicketId = '', startCreating = false, onNavigate }) {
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
  const [internalNote, setInternalNote] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [statusEdit, setStatusEdit] = useState(null)
  const selected = useMemo(
    () => tickets.find(ticket => ticket.id === selectedTicketId) || null,
    [tickets, selectedTicketId],
  )
  const selectedVersion = selected ? `${selected.id}:${selected.updated_at}:${selected.status}` : ''
  const editStatus = statusEdit?.version === selectedVersion ? statusEdit.value : selected?.status || ''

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
      setError(loadError?.message || 'Tiket support gagal dimuat.')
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
        if (active) setError(loadError?.message || 'Tiket support gagal dimuat.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [isAdmin])

  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel(`support-tickets:${profile.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => {
        void refresh().catch(loadError => setError(loadError?.message || 'Pembaruan tiket gagal dimuat.'))
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_messages' }, payload => {
        if (!selectedTicketId || payload.new.ticket_id === selectedTicketId) {
          void refresh().catch(loadError => setError(loadError?.message || 'Pesan terbaru gagal dimuat.'))
        }
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setError('Koneksi realtime tiket terputus. Muat ulang halaman untuk mencoba kembali.')
        }
      })
    return () => { void supabase.removeChannel(channel) }
  }, [profile.id, refresh, selectedTicketId])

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
      setError(createError?.message || 'Tiket gagal dibuat.')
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
      refreshMessage = ` Daftar tiket gagal diperbarui: ${loadError?.message || 'muat ulang halaman.'}`
    } finally {
      setBusy(false)
    }
    setNotice(`${result.attachmentError
      ? `Tiket dibuat, tetapi lampiran gagal dikirim: ${result.attachmentError}`
      : 'Tiket support berhasil dibuat.'}${refreshMessage}`)
  }

  const sendReply = async event => {
    event.preventDefault()
    if (!selected) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await sendTicketReply({ ticket: selected, body, internalNote, files })
    } catch (sendError) {
      setError(sendError?.message || 'Balasan gagal dikirim.')
      setBusy(false)
      return
    }
    setBody('')
    setFiles([])
    setInternalNote(false)
    try {
      await refresh()
      setNotice('Balasan berhasil dikirim.')
    } catch (loadError) {
      setError(`Balasan berhasil dikirim, tetapi riwayat gagal diperbarui: ${loadError?.message || 'muat ulang halaman.'}`)
    } finally {
      setBusy(false)
    }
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
      setError(updateError?.message || 'Pembaruan tiket gagal.')
      setBusy(false)
      return
    }
    try {
      await refresh()
      setNotice('Tiket berhasil diperbarui.')
    } catch (loadError) {
      setError(`Tiket berhasil diperbarui, tetapi daftar gagal dimuat ulang: ${loadError?.message || 'coba muat ulang halaman.'}`)
    } finally {
      setBusy(false)
    }
  }

  const downloadAttachment = async attachment => {
    setError('')
    const popup = window.open('about:blank', '_blank')
    if (!popup) {
      setError('Izinkan pop-up untuk mengunduh lampiran tiket.')
      return
    }
    popup.opener = null
    try {
      const url = await createTicketAttachmentUrl(attachment.storage_path)
      popup.location.href = url
    } catch (downloadError) {
      popup.close()
      setError(downloadError?.message || 'Lampiran gagal dibuka.')
    }
  }

  const canManage = Boolean(selected && (
    isAdmin
    || (role === 'technical_support' && selected.assigned_to === profile.id)
  ))

  const activeMobileView = selectedTicketId || creating ? 'detail' : mobileView

  return <section className={`support-center mobile-${activeMobileView} ${creating ? 'creating' : ''}`} aria-label="Tiket support">
    {error && <div className="support-retry" role="alert"><span>{error}</span><button className="table-action" onClick={() => void retryLoad()}>Muat ulang</button></div>}
    <aside className="support-inbox panel">
      <header><div><span>{customer ? 'RIWAYAT DUKUNGAN' : 'SUPPORT & SLA'}</span><h2>{customer ? 'Tiket saya' : 'Tiket ditugaskan'}</h2></div>{canCreate && <button className="primary-button" onClick={() => { setCreating(true); setMobileView('detail'); onNavigate(portalPagePath(role, 'Support')) }}><Plus size={14} />Buat tiket</button>}</header>
      {loading && <p className="support-state">Memuat tiket...</p>}
      {!loading && !tickets.length && <p className="support-state">{customer ? 'Belum ada tiket support.' : 'Tidak ada tiket yang dapat diakses akun ini.'}</p>}
      <div className="support-ticket-list">{tickets.map(ticket => <button key={ticket.id} className={`support-ticket-item ${selectedTicketId === ticket.id ? 'active' : ''}`} onClick={() => openTicket(ticket)}>
        <span>{ticket.company?.name || 'Perusahaan'} · {ticket.category}</span>
        <strong>{ticket.subject}</strong>
        <small>{formatTicketDate(ticket.updated_at)}</small>
        <em className={`status-badge ${ticket.status === 'resolved' || ticket.status === 'closed' ? 'paid' : 'in-progress'}`}>{statusLabel(ticket.status)}</em>
      </button>)}</div>
    </aside>

    <div className="support-thread panel">
      <button className="mobile-chat-back" type="button" onClick={returnToInbox}><ArrowLeft size={16} />Kembali ke daftar</button>
      {creating && customer && <div className="support-create">
        <header><div><span>PERMINTAAN BARU</span><h2>Buat tiket support</h2></div><button onClick={returnToInbox} aria-label="Tutup form"><X size={17} /></button></header>
        <form onSubmit={createTicket}>
          <label>Subjek<input name="subject" required maxLength="200" autoFocus /></label>
          <div className="form-row"><label>Kategori<select name="category"><option>Warehouse</option><option>Reports</option><option>Production</option><option>Customs</option><option>Other</option></select></label><label>Prioritas<select name="priority"><option value="normal">Normal</option><option value="high">Tinggi</option><option value="urgent">Urgent</option><option value="low">Rendah</option></select></label></div>
          <label>Deskripsi<textarea name="description" rows="5" required maxLength="10000" /></label>
          <label>Lampiran (PDF/JPG/PNG, maks. 10 MB per file)<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} /></label>
          {files.length > 0 && <small className="support-selected-files">{files.map(file => file.name).join(', ')}</small>}
          <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim tiket'}</button>
        </form>
      </div>}
      {!creating && !selected && <div className="support-empty"><MessageCircle size={27} /><strong>{selectedTicketId ? 'Tiket tidak tersedia' : 'Pilih tiket untuk melihat detail'}</strong><span>Detail, riwayat, dan balasan tiket akan tampil di sini.</span></div>}
      {!creating && selected && <>
        <header className="support-ticket-header"><div><span>{selected.company?.name || 'Perusahaan'} · {selected.category}</span><h2>{selected.subject}</h2><small>Dibuat {formatTicketDate(selected.created_at)} · prioritas {priorityLabel(selected.priority)}</small></div><em className={`status-badge ${selected.status === 'resolved' || selected.status === 'closed' ? 'paid' : 'in-progress'}`}>{statusLabel(selected.status)}</em></header>
        <div className="support-ticket-description"><strong>Deskripsi awal</strong><p>{selected.description}</p></div>
        {canManage && <form key={selectedVersion} className="support-ticket-controls" onSubmit={updateTicket}>
          <label>Status<select name="status" value={editStatus} onChange={event => setStatusEdit({ version: selectedVersion, value: event.target.value })}>{ticketStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Prioritas<select name="priority" defaultValue={selected.priority}>{priorities.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {isAdmin && <label>Ditugaskan ke<select name="assigned_to" defaultValue={selected.assigned_to || ''}>{!selected.assigned_to && <option value="">Belum ditugaskan</option>}{assignees.map(person => <option key={person.id} value={person.id}>{person.full_name} · {person.role.replaceAll('_', ' ')}</option>)}</select></label>}
          {['resolved', 'closed'].includes(editStatus) && <label className="support-resolution">Resolusi<textarea name="resolution" rows="2" defaultValue={selected.resolution || ''} maxLength="3000" /></label>}
          <button type="submit" className="table-action" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan perubahan'}</button>
        </form>}
        {selected.resolution && <div className="support-resolution-view"><strong>Resolusi</strong><p>{selected.resolution}</p></div>}
        <div className="support-messages" aria-live="polite">
          {(selected.messages || []).map(message => <article key={message.id} className={`support-message ${message.sender_id === profile.id ? 'own' : ''} ${message.is_internal_note ? 'internal' : ''}`}>
            <header><strong>{message.is_internal_note ? 'Catatan internal' : message.sender_id === profile.id ? 'Anda' : customer ? 'Tim Support' : 'Pelanggan'}</strong><time>{formatTicketDate(message.created_at)}</time></header>
            <p>{message.body}</p>
            {!!message.attachments?.length && <div className="support-attachments">{message.attachments.map(attachment => <button key={attachment.id} onClick={() => void downloadAttachment(attachment)}><Download size={14} />{attachment.file_name}</button>)}</div>}
          </article>)}
          {!selected.messages?.length && <p className="support-state">Belum ada balasan.</p>}
        </div>
        {(selected.status !== 'closed' && (customer ? !['resolved', 'closed'].includes(selected.status) : canManage)) && <form className="support-composer" onSubmit={sendReply}>
          <textarea value={body} onChange={event => setBody(event.target.value)} rows="2" maxLength="10000" placeholder={internalNote ? 'Tulis catatan internal...' : 'Tulis balasan...'} aria-label="Tulis balasan" />
          {canManage && <label className="support-internal-toggle"><input type="checkbox" checked={internalNote} onChange={event => setInternalNote(event.target.checked)} />Catatan internal (tidak terlihat customer)</label>}
          <div className="support-composer-actions"><label className="attachment-picker"><Paperclip size={15} />Lampirkan file<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} /></label>{files.length > 0 && <span>{files.map(file => file.name).join(', ')}</span>}<button type="submit" className="primary-button" disabled={busy}><Send size={14} />{busy ? 'Mengirim...' : 'Kirim balasan'}</button></div>
        </form>}
      </>}
    </div>
    {notice && <div className="consultation-feedback success" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Tutup"><X size={14} /></button></div>}
  </section>
}

export default SupportCenter
