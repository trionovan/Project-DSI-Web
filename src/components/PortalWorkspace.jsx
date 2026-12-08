import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, ChevronDown,
  ChevronRight, CircleCheck, Clock3, FileText, LayoutDashboard, LogOut, Menu, MessageCircle, Package,
  Plus, Search, Settings, TicketCheck, TrendingUp, Users, WalletCards, X,
} from 'lucide-react'
import ConsultationCenter, { NotificationBell } from './ConsultationCenter'
import BusinessDataDialog from './BusinessDataDialog'
import { getPortalRoute, portalPagePath } from '../utils/portalRoutes'
import {
  decideBusinessApproval,
  loadBusinessWorkspace,
} from '../services/businessService'

const dashboardDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
const currentDate = new Date().toISOString().slice(0, 10)

const seedData = {
  // Support tickets are outside the current business-data integration scope.
  tickets: [
    { id: 'TKT-0281', company: 'PT Nusantara Tekstil', subject: 'Sinkronisasi data stok gudang', category: 'Warehouse', priority: 'High', status: 'In Progress', description: 'Data stok belum tersinkron setelah penyesuaian.' },
    { id: 'TKT-0280', company: 'PT Nusantara Tekstil', subject: 'Akses laporan bulanan', category: 'Reports', priority: 'Normal', status: 'Waiting for Customer', description: 'Mohon konfirmasi periode laporan yang dibutuhkan.' },
  ],
}

const emptyBusinessData = {
  projects: [],
  services: [],
  contracts: [],
  quotations: [],
  invoices: [],
  approvals: [],
  companies: [],
  tasks: [],
  members: [],
  assignees: [],
}

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0)
}

function formatBusinessDate(value) {
  if (!value) return '—'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function statusLabel(status) {
  return ({
    active: 'Aktif',
    on_hold: 'Ditahan',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
    pending: 'Menunggu',
    in_progress: 'Berjalan',
    blocked: 'Terhambat',
    unpaid: 'Belum dibayar',
    pending_verification: 'Menunggu verifikasi',
    paid: 'Lunas',
    overdue: 'Terlambat',
    draft: 'Draft',
    sent: 'Dikirim',
    accepted: 'Diterima',
    rejected: 'Ditolak',
    expired: 'Kedaluwarsa',
    inactive: 'Tidak aktif',
    terminated: 'Dihentikan',
    approved: 'Disetujui',
  })[status] || status || '—'
}

function isOutstandingInvoice(invoice) {
  return ['unpaid', 'pending_verification', 'overdue'].includes(invoice.status)
}

function getInitials(value) {
  const parts = (value || '').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U'
}

function Logo({ inverse = false }) {
  return <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="esikatERP by DSI"><div className="brand-mark"><span /></div><div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div></div>
}

function Modal({ onClose, onSubmit, customerMode, defaultCompany }) {
  const handleSubmit = event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit(Object.fromEntries(form.entries()))
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="app-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header><div><span>ESIKATERP · DSI</span><h2 id="modal-title">Buat tiket support</h2></div><button onClick={onClose} aria-label="Tutup"><X size={19} /></button></header>
        <form onSubmit={handleSubmit}>
          {!customerMode && <label>Perusahaan<input name="company" required defaultValue={defaultCompany} /></label>}
          <label>Subjek<input name="subject" required placeholder="Ringkasan kendala" autoFocus /></label>
          <div className="form-row"><label>Kategori<select name="category"><option>Warehouse</option><option>Reports</option><option>Production</option><option>Customs</option><option>Other</option></select></label><label>Prioritas<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label></div>
          <label>Deskripsi<textarea name="description" rows="4" required placeholder="Jelaskan masalah dan langkah yang sudah dicoba" /></label>
          <footer><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button type="submit" className="primary-button">Simpan</button></footer>
        </form>
      </section>
    </div>
  )
}

function TableEmpty({ children }) {
  return <div className="empty-state"><FileText size={23} /><strong>{children}</strong><span>Data akan muncul di sini setelah tersedia.</span></div>
}

function BusinessLoadState({ loading, error, onRetry }) {
  if (loading) return <p className="business-load-state" role="status">Memuat data dari Supabase...</p>
  if (error) return <div className="business-load-state business-load-error" role="alert"><span>Data bisnis gagal dimuat: {error}</span><button className="table-action" onClick={onRetry}>Coba lagi</button></div>
  return null
}

function BusinessListControls({ status, onStatusChange, statuses, sortLabel, sortOrder, onSortChange }) {
  return <div className="business-list-controls">
    {statuses.length > 0 && <label>Filter status<select aria-label="Filter status" value={status} onChange={event => onStatusChange(event.target.value)}><option value="all">Semua status</option>{statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
    <label>Urutkan<select aria-label="Urutkan data" value={sortOrder} onChange={event => onSortChange(event.target.value)}><option value="asc">{sortLabel[0]}</option><option value="desc">{sortLabel[1]}</option></select></label>
  </div>
}

function TablePagination({ page, pageCount, onChange, total }) {
  if (pageCount <= 1) return <div className="business-pagination"><span>{total} data</span></div>
  return <div className="business-pagination"><span>Halaman {page} dari {pageCount} · {total} data</span><div><button className="table-action" disabled={page === 1} onClick={() => onChange(page - 1)}>Sebelumnya</button><button className="table-action" disabled={page === pageCount} onClick={() => onChange(page + 1)}>Berikutnya</button></div></div>
}

function filterBusinessRows(rows, query, status, searchText, statusOf, sortValue, sortOrder) {
  const normalizedQuery = query.trim().toLocaleLowerCase('id')
  return rows
    .filter(row => status === 'all' || statusOf(row) === status)
    .filter(row => !normalizedQuery || searchText(row).toLocaleLowerCase('id').includes(normalizedQuery))
    .sort((left, right) => {
      const a = sortValue(left) || ''
      const b = sortValue(right) || ''
      const comparison = String(a).localeCompare(String(b), 'id', { numeric: true, sensitivity: 'base' })
      return sortOrder === 'desc' ? -comparison : comparison
    })
}

function InvoiceRows({ invoices }) {
  if (!invoices.length) return <p className="business-inline-empty">Belum ada invoice.</p>
  return <div className="invoice-list">{invoices.map(item => <article key={item.id}><div><span>{item.number}</span><strong>{formatCurrency(item.total)}</strong></div><div><small>{formatBusinessDate(item.due_date)}</small><em className={item.status === 'paid' ? 'green' : item.status === 'pending_verification' ? 'blue' : 'yellow'}>{statusLabel(item.status)}</em></div></article>)}</div>
}

function InvoiceTable({ invoices, customer = false }) {
  const [expandedInvoiceId, setExpandedInvoiceId] = useState('')
  if (!invoices.length) return <TableEmpty>Belum ada invoice</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nomor invoice</th>{!customer && <th>Perusahaan</th>}<th>Tanggal terbit</th><th>Jatuh tempo</th><th>Jumlah</th><th>Status</th><th>Detail</th></tr></thead><tbody>{invoices.map(item => <Fragment key={item.id}><tr><td><b>{item.number}</b></td>{!customer && <td>{item.company?.name || '—'}</td>}<td>{formatBusinessDate(item.issue_date)}</td><td>{formatBusinessDate(item.due_date)}</td><td>{formatCurrency(item.total)}</td><td><em className={`status-badge ${item.status === 'paid' ? 'paid' : item.status === 'pending_verification' ? 'review' : item.status === 'overdue' || item.status === 'cancelled' ? 'delayed' : 'in-progress'}`}>{statusLabel(item.status)}</em></td><td><button className="table-action" onClick={() => setExpandedInvoiceId(current => current === item.id ? '' : item.id)}>{expandedInvoiceId === item.id ? 'Tutup' : 'Rincian'}</button></td></tr>{expandedInvoiceId === item.id && <tr><td colSpan={customer ? 6 : 7}><div className="invoice-detail">{(item.items || []).length ? item.items.map(line => <div key={line.id}><span>{line.description} · {line.qty} × {formatCurrency(line.unit_price)}</span><strong>{formatCurrency(line.subtotal)}</strong></div>) : <span>Tidak ada rincian item.</span>}</div></td></tr>}</Fragment>)}</tbody></table></div>
}

function TicketTable({ tickets, onStatus, customer = false }) {
  if (!tickets.length) return <TableEmpty>Belum ada tiket</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>ID</th><th>Subjek</th><th>Kategori</th><th>Prioritas</th><th>Status</th>{!customer && <th>Perusahaan</th>}</tr></thead><tbody>{tickets.map(ticket => <tr key={ticket.id}><td><b>{ticket.id}</b></td><td><strong>{ticket.subject}</strong><small className="cell-subtitle">{ticket.description}</small></td><td>{ticket.category}</td><td>{ticket.priority}</td><td>{customer ? <em className="status-badge in-progress">{ticket.status}</em> : <select className="inline-select" value={ticket.status} onChange={event => onStatus(ticket.id, event.target.value)}><option>Open</option><option>Assigned</option><option>In Progress</option><option>Waiting for Customer</option><option>Escalated</option><option>Resolved</option><option>Closed</option></select>}</td>{!customer && <td>{ticket.company}</td>}</tr>)}</tbody></table></div>
}

function ProjectTable({ projects, canManage = false, onManage }) {
  if (!projects.length) return <TableEmpty>Belum ada proyek</TableEmpty>
  const showManage = typeof canManage === 'function' ? canManage : () => canManage
  const hasManageColumn = projects.some(showManage)
  return <div className="responsive-table"><table><thead><tr><th>Perusahaan</th><th>Nama proyek</th><th>Progress</th><th>Tahap</th><th>Target selesai</th><th>Status</th>{hasManageColumn && <th>Aksi</th>}</tr></thead><tbody>{projects.map(project => <tr key={project.id}><td><b>{project.company?.name || '—'}</b></td><td>{project.name}</td><td><div className="table-progress"><i style={{ width: `${project.progress_percent}%` }} /><span>{project.progress_percent}%</span></div></td><td>{project.current_phase || '—'}</td><td>{formatBusinessDate(project.target_date)}</td><td><em className={`status-badge ${project.status === 'completed' ? 'paid' : project.status === 'on_hold' || project.status === 'cancelled' ? 'delayed' : 'in-progress'}`}>{statusLabel(project.status)}</em></td>{hasManageColumn && <td>{showManage(project) ? <button className="table-action" onClick={() => onManage(project)}>Kelola</button> : '—'}</td>}</tr>)}</tbody></table></div>
}

function ServiceTable({ services }) {
  if (!services.length) return <TableEmpty>Belum ada layanan aktif</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Paket layanan</th><th>Status</th><th>Aktif sampai</th></tr></thead><tbody>{services.map(service => <tr key={service.id}><td><b>{service.package_name}</b></td><td><em className={`status-badge ${service.status === 'active' ? 'paid' : 'review'}`}>{statusLabel(service.status)}</em></td><td>{formatBusinessDate(service.active_until)}</td></tr>)}</tbody></table></div>
}

function ContractTable({ contracts }) {
  if (!contracts.length) return <TableEmpty>Belum ada kontrak</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nomor kontrak</th><th>Judul</th><th>Mulai</th><th>Berakhir</th><th>Status</th></tr></thead><tbody>{contracts.map(contract => <tr key={contract.id}><td><b>{contract.number}</b></td><td>{contract.title}</td><td>{formatBusinessDate(contract.start_date)}</td><td>{formatBusinessDate(contract.end_date)}</td><td><em className={`status-badge ${contract.status === 'active' ? 'paid' : 'review'}`}>{statusLabel(contract.status)}</em></td></tr>)}</tbody></table></div>
}

function QuotationTable({ quotations }) {
  if (!quotations.length) return <TableEmpty>Belum ada quotation</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nomor</th><th>Perusahaan</th><th>Judul</th><th>Nilai</th><th>Berlaku sampai</th><th>Status</th></tr></thead><tbody>{quotations.map(quotation => <tr key={quotation.id}><td><b>{quotation.number}</b></td><td>{quotation.company?.name || '—'}</td><td>{quotation.title}</td><td>{formatCurrency(quotation.total)}</td><td>{formatBusinessDate(quotation.valid_until)}</td><td><em className={`status-badge ${quotation.status === 'accepted' ? 'paid' : quotation.status === 'rejected' || quotation.status === 'expired' ? 'delayed' : 'review'}`}>{statusLabel(quotation.status)}</em></td></tr>)}</tbody></table></div>
}

function ApprovalTable({ approvals, projects }) {
  if (!approvals.length) return <TableEmpty>Belum ada approval proyek</TableEmpty>
  const projectNames = new Map(projects.map(project => [project.id, project.name]))
  return <div className="responsive-table"><table><thead><tr><th>Approval</th><th>Proyek</th><th>Diminta</th><th>Status</th><th>Diputuskan</th></tr></thead><tbody>{approvals.map(approval => <tr key={approval.id}><td><b>{approval.title}</b><small className="cell-subtitle">{approval.description}</small></td><td>{projectNames.get(approval.project_id) || '—'}</td><td>{formatBusinessDate(approval.requested_at)}</td><td><em className={`status-badge ${approval.status === 'approved' ? 'paid' : approval.status === 'rejected' ? 'delayed' : 'review'}`}>{statusLabel(approval.status)}</em></td><td>{approval.decided_at ? formatBusinessDate(approval.decided_at) : '—'}</td></tr>)}</tbody></table></div>
}

function CompanyTable({ companies, businessData }) {
  const [expandedCompanyId, setExpandedCompanyId] = useState('')
  if (!companies.length) return <TableEmpty>Belum ada perusahaan</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nama perusahaan</th><th>Kode</th><th>Status</th><th>Layanan</th><th>Proyek</th><th>Invoice</th><th>Detail</th></tr></thead><tbody>{companies.map(item => {
    const companyServices = businessData.services.filter(service => service.company_id === item.id)
    const companyProjects = businessData.projects.filter(project => project.company_id === item.id)
    const companyInvoices = businessData.invoices.filter(invoice => invoice.company_id === item.id)
    return <Fragment key={item.id}><tr><td><b>{item.name}</b></td><td>{item.code}</td><td><em className={`status-badge ${item.is_active ? 'paid' : 'delayed'}`}>{item.is_active ? 'Aktif' : 'Tidak aktif'}</em></td><td>{companyServices.length}</td><td>{companyProjects.length}</td><td>{companyInvoices.length}</td><td><button className="table-action" onClick={() => setExpandedCompanyId(current => current === item.id ? '' : item.id)}>{expandedCompanyId === item.id ? 'Tutup' : 'Lihat'}</button></td></tr>{expandedCompanyId === item.id && <tr><td colSpan="7"><div className="company-detail"><section><strong>Layanan</strong>{companyServices.length ? companyServices.map(service => <span key={service.id}>{service.package_name} · {statusLabel(service.status)}</span>) : <span>Tidak ada layanan.</span>}</section><section><strong>Proyek</strong>{companyProjects.length ? companyProjects.map(project => <span key={project.id}>{project.name} · {project.progress_percent}%</span>) : <span>Tidak ada proyek.</span>}</section><section><strong>Invoice</strong>{companyInvoices.length ? companyInvoices.map(invoice => <span key={invoice.id}>{invoice.number} · {formatCurrency(invoice.total)} · {statusLabel(invoice.status)}</span>) : <span>Tidak ada invoice.</span>}</section></div></td></tr>}</Fragment>
  })}</tbody></table></div>
}

function usePortalSection(path, search, role, defaultSection, onNavigate) {
  const route = getPortalRoute(path)
  const params = new URLSearchParams(search)
  const hasConversationLink = params.has('conversation') || params.has('request')
  const active = hasConversationLink ? 'Konsultasi' : route?.section || defaultSection
  const setActive = section => onNavigate(portalPagePath(role, section))
  return [active, setActive, route?.conversationId || '']
}

function CustomerPortal({ data, businessData, businessLoading, businessError, approvalBusyId, onRetry, company, roleLabel, onModal, onTicketStatus, onApprovalDecision, leave, displayName, initials, profile, onNavigate, path, search }) {
  const [active, setActive, conversationId] = usePortalSection(path, search, profile.role, 'Beranda', onNavigate)
  const companyName = company?.name || 'Perusahaan belum terhubung'
  const companyInvoices = businessData.invoices
  const companyProjects = businessData.projects
  const companyServices = businessData.services.filter(service => service.status === 'active')
  const companyTickets = data.tickets.filter(item => item.company === companyName)
  const activeProject = companyProjects.find(project => !['completed', 'cancelled'].includes(project.status)) || companyProjects[0]
  const pendingApproval = businessData.approvals.find(item => item.status === 'pending')
  const outstandingInvoices = companyInvoices.filter(isOutstandingInvoice)
  const outstandingTotal = outstandingInvoices.reduce((total, invoice) => total + Number(invoice.total), 0)
  const lastActiveUntil = companyServices.map(item => item.active_until).filter(Boolean).sort().at(-1)
  const nav = [[LayoutDashboard, 'Beranda'], [BriefcaseBusiness, 'Layanan'], [FileText, 'Kontrak'], [WalletCards, 'Billing'], [TrendingUp, 'Proyek'], [CalendarDays, 'Konsultasi'], [TicketCheck, 'Support'], [Package, 'Knowledge Base']]
  const openTicket = () => onModal('ticket')

  return (
    <div className="portal-layout customer">
      <aside className="portal-sidebar"><Logo /><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => setActive(label)}><Icon size={18} /><span>{label}</span></button>)}</nav><div className="sidebar-account"><div className="avatar">{initials}</div><div><strong>{companyName}</strong><span>{displayName} · {roleLabel}</span></div><ChevronDown size={15} aria-label="Perusahaan aktif" /></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" aria-label="Menu"><Menu size={20} /></button><div className="breadcrumb">Customer Portal <ChevronRight size={14} /><strong>{active}</strong></div><div className="topbar-actions"><button aria-label="Cari"><Search size={18} /></button><NotificationBell profileId={profile.id} onNavigate={onNavigate} /><div className="top-avatar">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content">
          <div className="page-heading"><div><p>PORTAL PELANGGAN · {companyName.toUpperCase()}</p><h1>{active === 'Beranda' ? <>Selamat datang kembali, <span>{displayName}</span></> : active}</h1></div>{active === 'Support' && <button className="primary-button" onClick={openTicket}><Plus size={16} />Buat Tiket</button>}</div>
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Beranda' && <>
            <section className="customer-kpis"><article><div className="metric-icon blue"><Package size={19} /></div><div><span>Layanan Aktif</span><strong>{companyServices.length} Paket</strong></div><small>{lastActiveUntil ? `Valid sampai ${new Date(`${lastActiveUntil}T00:00:00`).getFullYear()}` : 'Tidak ada layanan aktif'}</small></article><article><div className="metric-icon amber"><WalletCards size={19} /></div><div><span>Tagihan Belum Lunas</span><strong>{formatCurrency(outstandingTotal)}</strong></div><small className="warning">{outstandingInvoices.length} invoice</small></article><article><div className="metric-icon green"><TrendingUp size={19} /></div><div><span>Progres Implementasi</span><strong>{activeProject?.progress_percent ?? 0}%</strong></div><div className="progress"><i style={{ width: `${activeProject?.progress_percent ?? 0}%` }} /></div></article></section>
            <div className="customer-grid"><section className="panel project-panel"><div className="panel-head"><div><span>PROYEK AKTIF</span><h2>{activeProject?.name || 'Belum ada proyek'}</h2></div><button onClick={() => setActive('Proyek')}>Lihat Detail <ArrowRight size={14} /></button></div>{activeProject ? <><div className="project-status"><span className="status-pill in-progress">{activeProject.progress_percent}% selesai</span><strong>{activeProject.current_phase || 'Tahapan belum ditentukan'}</strong></div><div className="timeline">{activeProject.phases.length ? activeProject.phases.map(phase => <div className={phase.status === 'completed' ? 'done' : phase.status === 'in_progress' ? 'current' : ''} key={phase.id}><b>{phase.status === 'completed' ? <CircleCheck size={15} /> : phase.sort_order}</b><span>{phase.name}</span></div>) : <p className="business-inline-empty">Belum ada tahapan proyek.</p>}</div></> : <TableEmpty>Belum ada proyek aktif</TableEmpty>}
              <div className="approval-card">{pendingApproval ? <><div><Clock3 size={18} /><span><strong>Approval diperlukan</strong><small>{pendingApproval.title}</small></span></div><div className="approval-actions"><button disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'approved')}>{approvalBusyId === pendingApproval.id ? 'Menyimpan...' : 'Setujui'}</button><button className="approval-reject" disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'rejected')}>Tolak</button></div></> : <span className="business-inline-empty">Tidak ada approval yang perlu ditinjau.</span>}</div>
            </section>
              <section className="panel invoice-panel"><div className="panel-head"><div><span>BILLING</span><h2>Invoice terbaru</h2></div><button onClick={() => setActive('Billing')}>Semua <ArrowRight size={14} /></button></div><InvoiceRows invoices={companyInvoices.slice(0, 3)} /></section></div>
          </>}
          {active === 'Billing' && <section className="panel data-panel"><div className="panel-head"><div><span>PEMBAYARAN</span><h2>Invoice perusahaan</h2></div><span>{companyInvoices.length} invoice</span></div><InvoiceTable invoices={companyInvoices} customer /></section>}
          {active === 'Support' && <section className="panel data-panel"><div className="panel-head"><div><span>DUKUNGAN</span><h2>Tiket support</h2></div><span>{companyTickets.length} tiket</span></div><TicketTable tickets={companyTickets} onStatus={onTicketStatus} customer /></section>}
          {active === 'Proyek' && <section className="panel data-panel"><div className="panel-head"><div><span>IMPLEMENTASI</span><h2>Proyek perusahaan</h2></div></div><ProjectTable projects={companyProjects} /></section>}
          {active === 'Layanan' && <section className="panel data-panel"><div className="panel-head"><div><span>LANGGANAN</span><h2>Layanan perusahaan</h2></div><span>{businessData.services.length} layanan</span></div><ServiceTable services={businessData.services} /></section>}
          {active === 'Kontrak' && <section className="panel data-panel"><div className="panel-head"><div><span>DOKUMEN KERJA SAMA</span><h2>Kontrak perusahaan</h2></div><span>{businessData.contracts.length} kontrak</span></div><ContractTable contracts={businessData.contracts} /></section>}
          {active === 'Konsultasi' && <ConsultationCenter profile={profile} role="customer" search={search} conversationId={conversationId} onNavigate={onNavigate} />}
          {active === 'Knowledge Base' && <section className="panel module-summary"><div className="metric-icon blue"><Package size={20} /></div><h2>{active}</h2><p>Panduan penggunaan untuk modul esikatERP perusahaan Anda.</p><button className="secondary-button" onClick={() => setActive('Beranda')}>Kembali ke beranda <ArrowRight size={15} /></button></section>}
        </div>
      </main>
    </div>
  )
}

function EmployeePortal({ data, businessData, businessLoading, businessError, onRetry, company, roleLabel, displayName, initials, profile, unreadConsultationCount, setUnreadConsultationCount, onCreateProject, onCreateInvoice, onManageProject, leave, onTicketStatus, onNavigate, path, search }) {
  const [active, navigateToSection, conversationId] = usePortalSection(path, search, profile.role, 'Dashboard', onNavigate)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('asc')
  const [page, setPage] = useState(1)
  const setActive = section => {
    navigateToSection(section)
    setPage(1)
    setStatusFilter('all')
  }
  const pageSize = 10
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin'
  const canCreateProject = isAdmin || profile.role === 'project_manager'
  const canCreateInvoice = isAdmin || profile.role === 'finance'
  const canManageProject = project => isAdmin || (profile.role === 'project_manager' && project.project_manager_id === profile.id)
  const nav = [[LayoutDashboard, 'Dashboard'], [Users, 'CRM'], [CalendarDays, 'Konsultasi'], [FileText, 'Proposal'], [WalletCards, 'Finance'], [BriefcaseBusiness, 'Proyek'], [TicketCheck, 'Support'], [BarChart3, 'Laporan'], [Settings, 'Admin']]
  const activeProjects = businessData.projects.filter(project => ['active', 'on_hold'].includes(project.status))
  const delayedProjects = activeProjects.filter(project => project.target_date && project.target_date < currentDate)
  const outstandingInvoices = businessData.invoices.filter(isOutstandingInvoice)
  const outstandingTotal = outstandingInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0)
  const pendingApprovals = businessData.approvals.filter(approval => approval.status === 'pending')
  const pendingVerifications = businessData.invoices.filter(invoice => invoice.status === 'pending_verification')
  const quotationStatuses = [
    { value: 'draft', label: 'Draft' },
    { value: 'sent', label: 'Dikirim' },
    { value: 'accepted', label: 'Diterima' },
    { value: 'rejected', label: 'Ditolak' },
    { value: 'expired', label: 'Kedaluwarsa' },
  ]
  const resetPage = setter => value => {
    setter(value)
    setPage(1)
  }
  const visibleCompanies = useMemo(() => filterBusinessRows(
    businessData.companies,
    query,
    statusFilter,
    item => `${item.name} ${item.code}`,
    item => item.is_active ? 'active' : 'inactive',
    item => item.name,
    sortOrder,
  ), [businessData.companies, query, statusFilter, sortOrder])
  const visibleProjects = useMemo(() => filterBusinessRows(
    businessData.projects,
    query,
    statusFilter,
    item => `${item.name} ${item.company?.name || ''} ${item.current_phase}`,
    item => item.status,
    item => item.target_date || item.name,
    sortOrder,
  ), [businessData.projects, query, statusFilter, sortOrder])
  const visibleInvoices = useMemo(() => filterBusinessRows(
    businessData.invoices,
    query,
    statusFilter,
    item => `${item.number} ${item.company?.name || ''}`,
    item => item.status,
    item => item.due_date || item.number,
    sortOrder,
  ), [businessData.invoices, query, statusFilter, sortOrder])
  const visibleQuotations = useMemo(() => filterBusinessRows(
    businessData.quotations,
    query,
    statusFilter,
    item => `${item.number} ${item.title} ${item.company?.name || ''}`,
    item => item.status,
    item => item.created_at || item.number,
    sortOrder,
  ), [businessData.quotations, query, statusFilter, sortOrder])
  const pageCount = rows => Math.max(1, Math.ceil(rows.length / pageSize))
  const pageForRows = rows => Math.min(page, pageCount(rows))
  const rowsForPage = rows => {
    const currentPage = pageForRows(rows)
    return rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  }
  const onSearch = event => {
    setQuery(event.target.value)
    setPage(1)
  }
  const onStatusFilter = resetPage(setStatusFilter)
  const onSortOrder = resetPage(setSortOrder)
  const invoiceStatusOptions = [...new Set(businessData.invoices.map(invoice => invoice.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))
  const projectStatusOptions = [...new Set(businessData.projects.map(project => project.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))

  return (
    <div className="portal-layout employee">
      <aside className="portal-sidebar employee-sidebar"><Logo inverse /><div className="sidebar-section">WORKSPACE</div><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => setActive(label)}><Icon size={18} /><span>{label}</span>{label === 'Support' && <b>{data.tickets.filter(ticket => !['Closed', 'Resolved'].includes(ticket.status)).length}</b>}</button>)}</nav><div className="sidebar-account dark"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>{roleLabel} · {company?.name || 'DSI'}</span></div><button onClick={leave} aria-label="Keluar"><LogOut size={16} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar employee-topbar"><label className="global-search"><Search size={17} /><input aria-label="Cari data" placeholder="Cari perusahaan, proyek, invoice..." value={query} onChange={onSearch} /><kbd>Ctrl K</kbd></label><div className="topbar-actions"><NotificationBell profileId={profile.id} onNavigate={onNavigate} onUnreadConsultationChange={setUnreadConsultationCount} /><div className="top-avatar navy">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content employee-content">
          <div className="page-heading"><div><p>{active === 'Dashboard' ? `${roleLabel.toUpperCase()} · DASHBOARD` : `WORKSPACE · ${active.toUpperCase()}`}</p><h1>{active === 'Dashboard' ? 'Ringkasan Bisnis' : active}</h1></div><div className="heading-actions">{active === 'Proyek' && canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />Buat proyek</button>}{active === 'Finance' && canCreateInvoice && <button className="primary-button" onClick={onCreateInvoice}><Plus size={15} />Buat invoice</button>}</div></div>
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Dashboard' && <>
            <section className="dashboard-welcome"><div className="welcome-mark"><TrendingUp size={23} /></div><div className="welcome-copy"><span>{dashboardDate} · IKHTISAR EKSEKUTIF</span><h2>Halo, {displayName}</h2><p>Pantau perusahaan, progres proyek, dan tindak lanjut bisnis dari satu tempat.</p></div><div className="welcome-actions">{canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />Buat proyek</button>}{canCreateInvoice && <button className="secondary-button" onClick={onCreateInvoice}><Plus size={15} />Buat invoice</button>}</div></section>
            <section className="employee-kpis"><article><div><span>Perusahaan</span><strong>{businessData.companies.length}</strong><small className="up">Perusahaan aktif</small></div><Users size={21} /></article><article><div><span>Quotation terkirim</span><strong>{businessData.quotations.filter(quotation => quotation.status === 'sent').length}</strong><small className="up">Menunggu respons</small></div><FileText size={21} /></article><article><div><span>Proyek berjalan</span><strong>{activeProjects.length}</strong><small className="danger">{delayedProjects.length} melewati target</small></div><BriefcaseBusiness size={21} /></article><article><div><span>Outstanding</span><strong>{formatCurrency(outstandingTotal)}</strong><small className="up">{outstandingInvoices.length} invoice belum lunas</small></div><WalletCards size={21} /></article></section>
            <div className="employee-grid"><section className="panel pipeline-panel"><div className="panel-head"><div><span>PROPOSAL & PENAWARAN</span><h2>Status quotation</h2></div><button onClick={() => setActive('Proposal')}>Lihat quotation <ArrowRight size={14} /></button></div><div className="pipeline-counts">{quotationStatuses.map(({ value, label }) => { const count = businessData.quotations.filter(item => item.status === value).length; const total = businessData.quotations.length; return <div key={value}><div className="pipeline-stage-heading"><span>{label}</span><strong>{count}</strong></div><div className="pipeline-stage-track"><i style={{ width: `${total ? count / total * 100 : 0}%` }} /></div></div> })}</div></section>
              <section className="panel action-panel"><div className="panel-head"><div><span>PERLU PERHATIAN</span><h2>Tindak lanjut</h2></div><b>{pendingApprovals.length + pendingVerifications.length + delayedProjects.length}</b></div><div className="action-list"><article><div className="action-icon"><FileText size={17} /></div><div><strong>Approval proyek</strong><span>{pendingApprovals.length} menunggu keputusan</span></div><button onClick={() => setActive('Proyek')}>Buka</button></article><article><div className="action-icon amber"><WalletCards size={17} /></div><div><strong>Pembayaran perlu verifikasi</strong><span>{pendingVerifications.length} invoice</span></div><button onClick={() => setActive('Finance')}>Buka</button></article><article><div className="action-icon red"><BriefcaseBusiness size={17} /></div><div><strong>Proyek melewati target</strong><span>{delayedProjects.length} proyek</span></div><button onClick={() => setActive('Proyek')}>Buka</button></article>{isAdmin && <article><div className="action-icon green"><MessageCircle size={17} /></div><div><strong>Permintaan konsultasi baru</strong><span>{unreadConsultationCount} belum dibaca</span></div><button onClick={() => setActive('Konsultasi')}>Buka</button></article>}</div></section></div>
            <section className="panel data-panel"><div className="panel-head"><div><span>PROJECT DELIVERY</span><h2>Proyek terbaru</h2></div><button onClick={() => setActive('Proyek')}>Semua proyek <ArrowRight size={14} /></button></div><ProjectTable projects={businessData.projects.slice(0, 3)} canManage={canManageProject} onManage={onManageProject} /></section>
          </>}
          {active === 'CRM' && <section className="panel data-panel"><div className="panel-head"><div><span>CRM PERUSAHAAN</span><h2>{visibleCompanies.length} perusahaan</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={[{ value: 'active', label: 'Aktif' }, { value: 'inactive', label: 'Tidak aktif' }]} sortLabel={['Nama A–Z', 'Nama Z–A']} sortOrder={sortOrder} onSortChange={onSortOrder} /><CompanyTable companies={rowsForPage(visibleCompanies)} businessData={businessData} /><TablePagination page={pageForRows(visibleCompanies)} pageCount={pageCount(visibleCompanies)} onChange={setPage} total={visibleCompanies.length} /></section>}
          {active === 'Proposal' && <section className="panel data-panel"><div className="panel-head"><div><span>PROPOSAL & PENAWARAN</span><h2>{visibleQuotations.length} quotation</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={quotationStatuses} sortLabel={['Terlama', 'Terbaru']} sortOrder={sortOrder} onSortChange={onSortOrder} /><QuotationTable quotations={rowsForPage(visibleQuotations)} /><TablePagination page={pageForRows(visibleQuotations)} pageCount={pageCount(visibleQuotations)} onChange={setPage} total={visibleQuotations.length} /></section>}
          {active === 'Finance' && <section className="panel data-panel"><div className="panel-head"><div><span>FINANCE</span><h2>{visibleInvoices.length} invoice · {formatCurrency(outstandingTotal)} outstanding</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={invoiceStatusOptions} sortLabel={['Jatuh tempo terdekat', 'Jatuh tempo terjauh']} sortOrder={sortOrder} onSortChange={onSortOrder} /><InvoiceTable invoices={rowsForPage(visibleInvoices)} /><TablePagination page={pageForRows(visibleInvoices)} pageCount={pageCount(visibleInvoices)} onChange={setPage} total={visibleInvoices.length} /></section>}
          {active === 'Support' && <section className="panel data-panel"><div className="panel-head"><div><span>SUPPORT & SLA</span><h2>{data.tickets.length} tiket tercatat</h2></div></div><TicketTable tickets={data.tickets} onStatus={onTicketStatus} /></section>}
          {active === 'Proyek' && <><section className="panel data-panel"><div className="panel-head"><div><span>DELIVERY</span><h2>{visibleProjects.length} proyek implementasi</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={projectStatusOptions} sortLabel={['Target terdekat', 'Target terjauh']} sortOrder={sortOrder} onSortChange={onSortOrder} /><ProjectTable projects={rowsForPage(visibleProjects)} canManage={canManageProject} onManage={onManageProject} /><TablePagination page={pageForRows(visibleProjects)} pageCount={pageCount(visibleProjects)} onChange={setPage} total={visibleProjects.length} /></section><section className="panel data-panel"><div className="panel-head"><div><span>KEPUTUSAN PELANGGAN</span><h2>Riwayat approval proyek</h2></div></div><ApprovalTable approvals={businessData.approvals} projects={businessData.projects} /></section></>}
          {active === 'Konsultasi' && <ConsultationCenter profile={profile} role={profile.role} search={search} conversationId={conversationId} onNavigate={onNavigate} />}
          {active === 'Laporan' && <section className="panel module-summary"><div className="metric-icon blue"><BarChart3 size={20} /></div><h2>Ringkasan laporan</h2><p>{businessData.companies.length} perusahaan, {businessData.projects.length} proyek, {businessData.quotations.length} quotation, dan {businessData.invoices.length} invoice tercatat.</p></section>}
          {active === 'Admin' && <section className="panel module-summary"><div className="metric-icon blue"><Settings size={20} /></div><h2>Pengaturan workspace</h2><p>Pengelolaan akun dan hak akses dilakukan melalui Supabase. Data yang terlihat di workspace ini mengikuti role dan kebijakan akses akun Anda.</p></section>}
        </div>
      </main>
    </div>
  )
}

export default function PortalWorkspace({ profile, company, roleLabel, path, search, onNavigate, onSignOut, logoutError }) {
  const [data, setData] = useState(() => ({ tickets: [...seedData.tickets] }))
  const [businessData, setBusinessData] = useState(emptyBusinessData)
  const [businessLoading, setBusinessLoading] = useState(true)
  const [businessError, setBusinessError] = useState('')
  const [modal, setModal] = useState(null)
  const [businessDialog, setBusinessDialog] = useState(null)
  const [approvalBusyId, setApprovalBusyId] = useState('')
  const [toast, setToast] = useState('')
  const [unreadConsultationCount, setUnreadConsultationCount] = useState(0)
  const customer = profile.role === 'customer'
  const displayName = profile.full_name || profile.email || 'Pengguna'
  const initials = getInitials(displayName)
  const companyId = company?.id

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = message => setToast(message)
  const refreshBusinessData = useCallback(async (initialLoad = false) => {
    if (!initialLoad) {
      setBusinessLoading(true)
      setBusinessError('')
    }
    try {
      const loaded = await loadBusinessWorkspace(profile.role, companyId)
      setBusinessData(loaded)
      return true
    } catch (loadError) {
      setBusinessError(loadError?.message || 'Terjadi kesalahan saat memuat data bisnis.')
      return false
    } finally {
      setBusinessLoading(false)
    }
  }, [companyId, profile.role])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshBusinessData(true)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [refreshBusinessData])

  const update = (collection, id, changes) => setData(current => ({
    ...current,
    [collection]: current[collection].map(item => item.id === id ? { ...item, ...changes } : item),
  }))
  const saveForm = form => {
    if (modal === 'ticket') {
      const ticket = { ...form, id: `TKT-${Date.now().toString().slice(-6)}`, company: customer ? company?.name : form.company, status: 'Open', createdAt: new Date().toISOString() }
      setData(current => ({ ...current, tickets: [ticket, ...current.tickets] }))
      setModal(null)
      notify('Tiket support tersimpan sementara.')
    }
  }
  const changeTicketStatus = (id, status) => {
    update('tickets', id, { status })
    notify(`Status tiket ${id} diperbarui menjadi ${status}.`)
  }
  const changeApprovalDecision = async (id, decision) => {
    setApprovalBusyId(id)
    try {
      await decideBusinessApproval(id, decision)
      notify(decision === 'approved' ? 'Approval berhasil disetujui.' : 'Approval berhasil ditolak.')
      await refreshBusinessData()
    } catch (decisionError) {
      notify(`Keputusan approval gagal disimpan: ${decisionError?.message || 'Terjadi kesalahan.'}`)
    } finally {
      setApprovalBusyId('')
    }
  }
  const handleBusinessDialogSaved = async () => {
    const refreshed = await refreshBusinessData()
    if (!refreshed) throw new Error('Data berhasil dikirim, tetapi daftar terbaru gagal dimuat. Coba muat ulang data.')
    notify('Data berhasil disimpan.')
  }
  const leave = () => onSignOut()

  return <>
    {customer
      ? <CustomerPortal data={data} businessData={businessData} businessLoading={businessLoading} businessError={businessError} approvalBusyId={approvalBusyId} onRetry={() => void refreshBusinessData()} company={company} roleLabel={roleLabel} onModal={setModal} onTicketStatus={changeTicketStatus} onApprovalDecision={changeApprovalDecision} leave={leave} displayName={displayName} initials={initials} profile={profile} onNavigate={onNavigate} path={path} search={search} />
      : <EmployeePortal data={data} businessData={businessData} businessLoading={businessLoading} businessError={businessError} onRetry={() => void refreshBusinessData()} company={company} roleLabel={roleLabel} displayName={displayName} initials={initials} profile={profile} unreadConsultationCount={unreadConsultationCount} setUnreadConsultationCount={setUnreadConsultationCount} onCreateProject={() => setBusinessDialog({ mode: 'create-project' })} onCreateInvoice={() => setBusinessDialog({ mode: 'create-invoice' })} onManageProject={project => setBusinessDialog({ mode: 'manage-project', project })} leave={leave} onTicketStatus={changeTicketStatus} onNavigate={onNavigate} path={path} search={search} />}
    {businessDialog && <BusinessDataDialog mode={businessDialog.mode} project={businessDialog.project} businessData={businessData} profile={profile} onClose={() => setBusinessDialog(null)} onSaved={handleBusinessDialogSaved} />}
    {modal && <Modal onClose={() => setModal(null)} onSubmit={saveForm} customerMode={customer} defaultCompany={company?.name || 'DSI'} />}
    {toast && <div className="toast-message" role="status"><CircleCheck size={17} />{toast}<button onClick={() => setToast('')} aria-label="Tutup notifikasi"><X size={15} /></button></div>}
    {logoutError && <div className="toast-message auth-error-toast" role="alert"><X size={17} />{logoutError}</div>}
  </>
}
