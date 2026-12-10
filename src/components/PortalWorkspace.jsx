import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, ChevronDown,
  ChevronRight, CircleCheck, CircleDollarSign, Clock3, FileText, Inbox,
  LayoutDashboard, LogOut, Menu, MessageCircle, Package, Plus, Search,
  Settings, ShieldCheck, TicketCheck, TrendingUp, Upload, Users, WalletCards, X,
} from 'lucide-react'
import ConsultationCenter, { NotificationBell } from './ConsultationCenter'
import BusinessDataDialog from './BusinessDataDialog'
import PaymentProofDialog from './PaymentProofDialog'
import SupportCenter from './SupportCenter'
import { getPortalRoute, portalPagePath } from '../utils/portalRoutes'
import {
  decideBusinessApproval,
  loadBusinessWorkspace,
} from '../services/businessService'
import {
  createPaymentProofUrl,
  reviewPayment,
  submitPaymentProof,
} from '../services/financeSupportService'
import { loadAdminDashboardData, loadCustomerDashboardActivity } from '../services/dashboardService'

const dashboardDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
const currentDate = new Date().toISOString().slice(0, 10)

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
    submitted: 'Menunggu verifikasi',
    verified: 'Terverifikasi',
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
    open: 'Baru',
    waiting_customer: 'Menunggu pelanggan',
    resolved: 'Selesai',
    closed: 'Ditutup',
  })[status] || status || '—'
}

function isOutstandingInvoice(invoice) {
  return ['unpaid', 'pending_verification', 'overdue'].includes(invoice.status)
}

function getInitials(value) {
  const parts = (value || '').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U'
}

function usePortalDrawer() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    const closeOnEscape = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.documentElement.style.overflow = previousRootOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return [open, setOpen]
}

function Logo({ inverse = false }) {
  return <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="esikatERP by DSI"><div className="brand-mark"><span /></div><div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div></div>
}

function TableEmpty({ children }) {
  return <div className="empty-state"><FileText size={23} /><strong>{children}</strong><span>Data akan muncul di sini setelah tersedia.</span></div>
}

function BusinessLoadState({ loading, error, onRetry }) {
  if (loading) return <p className="business-load-state" role="status">Memuat data dari Supabase...</p>
  if (error) return <div className="business-load-state business-load-error" role="alert"><span>Data bisnis gagal dimuat: {error}</span><button className="table-action" onClick={onRetry}>Coba lagi</button></div>
  return null
}

function DashboardSkeleton({ count = 3 }) {
  return <div className="dashboard-skeleton-grid" role="status" aria-label="Memuat ringkasan dashboard">
    {Array.from({ length: count }, (_, index) => <div className="dashboard-skeleton" key={index}><i /><i /><i /></div>)}
  </div>
}

function DashboardEmpty({ icon: Icon = Inbox, children }) {
  return <div className="dashboard-empty"><Icon size={22} /><span>{children}</span></div>
}

function statusTotal(rows = [], status) {
  return rows.reduce((total, row) => total + (row.status === status ? Number(row.total || 0) : 0), 0)
}

function groupDashboardCounts(rows = [], key) {
  const grouped = new Map()
  rows.forEach(row => grouped.set(row[key], (grouped.get(row[key]) || 0) + Number(row.total || 0)))
  return [...grouped].map(([status, total]) => ({ status, total }))
}

function StatusChart({ title, rows, labels, colors }) {
  const total = rows.reduce((sum, row) => sum + Number(row.total || 0), 0)
  return <article className="panel dashboard-chart-card">
    <header><h3>{title}</h3><span>{total.toLocaleString('id-ID')} total</span></header>
    {!total
      ? <DashboardEmpty>Tidak ada data untuk ditampilkan.</DashboardEmpty>
      : <div className="dashboard-bars">{rows.map((row, index) => {
        const label = labels[row.status] || labels[row.priority] || row.status || row.priority
        const value = Number(row.total || 0)
        return <div className="dashboard-bar-row" key={`${row.status || ''}-${row.priority || ''}`}>
          <span>{label}</span><div><i style={{ width: `${Math.max(3, value / total * 100)}%`, background: colors[index % colors.length] }} /></div><strong>{value.toLocaleString('id-ID')}</strong>
        </div>
      })}</div>}
  </article>
}

function ActivityFeed({ items, loading, error, emptyText = 'Belum ada aktivitas terbaru.' }) {
  if (loading) return <DashboardSkeleton count={1} />
  if (error) return <div className="dashboard-inline-error" role="alert">{error}</div>
  if (!items.length) return <DashboardEmpty icon={Activity}>{emptyText}</DashboardEmpty>
  return <div className="dashboard-activity-list">{items.map(item => <article key={item.id}>
    <span className={`activity-icon ${item.kind || ''}`}>{item.kind === 'payment' ? <CircleDollarSign size={16} /> : item.kind === 'ticket' ? <TicketCheck size={16} /> : item.kind === 'message' ? <MessageCircle size={16} /> : item.kind === 'audit' ? <ShieldCheck size={16} /> : <Activity size={16} />}</span>
    <div><strong>{item.title}</strong><p>{item.detail}</p></div>
    <time dateTime={item.createdAt}>{new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(item.createdAt))}</time>
  </article>)}</div>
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

function InvoiceTable({ invoices, customer = false, canReviewPayments = false, reviewBusyId = '', onUploadProof, onReviewPayment, onDownloadProof }) {
  const [expandedInvoiceId, setExpandedInvoiceId] = useState('')
  if (!invoices.length) return <TableEmpty>Belum ada invoice</TableEmpty>
  const hasActions = customer || canReviewPayments
  return <div className="responsive-table"><table><thead><tr><th>Nomor invoice</th>{!customer && <th>Perusahaan</th>}<th>Tanggal terbit</th><th>Jatuh tempo</th><th>Jumlah</th><th>Status</th><th>Detail</th>{hasActions && <th>Tindakan</th>}</tr></thead><tbody>{invoices.map(item => {
    const payments = item.payments || []
    const pendingPayment = payments.find(payment => payment.status === 'submitted')
    return <Fragment key={item.id}><tr><td><b>{item.number}</b></td>{!customer && <td>{item.company?.name || '—'}</td>}<td>{formatBusinessDate(item.issue_date)}</td><td>{formatBusinessDate(item.due_date)}</td><td>{formatCurrency(item.total)}</td><td><em className={`status-badge ${item.status === 'paid' ? 'paid' : item.status === 'pending_verification' ? 'review' : item.status === 'overdue' || item.status === 'cancelled' ? 'delayed' : 'in-progress'}`}>{statusLabel(item.status)}</em></td><td><button className="table-action" onClick={() => setExpandedInvoiceId(current => current === item.id ? '' : item.id)}>{expandedInvoiceId === item.id ? 'Tutup' : 'Rincian'}</button></td>{hasActions && <td>{customer && ['unpaid', 'overdue'].includes(item.status) ? <button className="table-action" onClick={() => onUploadProof(item)}>Kirim bukti</button> : canReviewPayments && pendingPayment ? <button className="table-action" disabled={reviewBusyId === pendingPayment.id} onClick={() => onReviewPayment(pendingPayment, 'verified')}>{reviewBusyId === pendingPayment.id ? 'Menyimpan...' : 'Verifikasi'}</button> : '—'}</td>}</tr>{expandedInvoiceId === item.id && <tr><td colSpan={customer ? 7 : hasActions ? 8 : 7}><div className="invoice-detail">{(item.items || []).length ? item.items.map(line => <div key={line.id}><span>{line.description} · {line.qty} × {formatCurrency(line.unit_price)}</span><strong>{formatCurrency(line.subtotal)}</strong></div>) : <span>Tidak ada rincian item.</span>}</div><div className="payment-history"><strong>Riwayat transaksi</strong>{payments.length ? payments.map(payment => <article key={payment.id}><div><span>{statusLabel(payment.status)} · {payment.method.replaceAll('_', ' ')} · {formatBusinessDate(payment.created_at)}</span><small>{payment.notes || (payment.verified_at ? `Diproses ${formatBusinessDate(payment.verified_at)}` : '')}</small></div><div className="row-actions"><button className="table-action" onClick={() => onDownloadProof(payment.proof_file_path)}>Bukti</button>{canReviewPayments && payment.status === 'submitted' && <><button className="table-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'verified')}>Verifikasi</button><button className="table-action danger-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'rejected')}>Tolak</button></>}</div></article>) : <span>Belum ada transaksi pembayaran.</span>}</div></td></tr>}</Fragment>
  })}</tbody></table></div>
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

function CustomerPortal({ businessData, businessLoading, businessError, dashboardActivity, activityLoading, activityError, approvalBusyId, onRetry, company, roleLabel, onUploadProof, onPaymentReview, onProofDownload, onApprovalDecision, leave, displayName, initials, profile, onNavigate, path, search }) {
  const [active, setActive, conversationId] = usePortalSection(path, search, profile.role, 'Beranda', onNavigate)
  const [sidebarOpen, setSidebarOpen] = usePortalDrawer()
  const companyName = company?.name || 'Perusahaan belum terhubung'
  const companyInvoices = businessData.invoices
  const companyProjects = businessData.projects
  const companyServices = businessData.services.filter(service => service.status === 'active')
  const activeProject = companyProjects.find(project => !['completed', 'cancelled'].includes(project.status)) || companyProjects[0]
  const pendingApproval = businessData.approvals.find(item => item.status === 'pending')
  const outstandingInvoices = companyInvoices.filter(isOutstandingInvoice)
  const outstandingTotal = outstandingInvoices.reduce((total, invoice) => total + Number(invoice.total), 0)
  const paidInvoices = companyInvoices.filter(invoice => invoice.status === 'paid').length
  const pendingInvoices = companyInvoices.filter(invoice => invoice.status === 'pending_verification').length
  const unpaidInvoices = companyInvoices.filter(invoice => ['unpaid', 'overdue'].includes(invoice.status)).length
  const invoiceCount = companyInvoices.length
  const progressPercent = Math.max(0, Math.min(100, activeProject?.progress_percent || 0))
  const lastActiveUntil = companyServices.map(item => item.active_until).filter(Boolean).sort().at(-1)
  const nav = [[LayoutDashboard, 'Beranda'], [BriefcaseBusiness, 'Layanan'], [FileText, 'Kontrak'], [WalletCards, 'Billing'], [TrendingUp, 'Proyek'], [CalendarDays, 'Konsultasi'], [TicketCheck, 'Support'], [Package, 'Knowledge Base']]
  const supportTicketId = new URLSearchParams(search).get('ticket') || ''

  return (
    <div className="portal-layout customer">
      {sidebarOpen && <button className="portal-drawer-overlay" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)} />}
      <aside id="portal-navigation" className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`}><Logo /><button className="portal-drawer-close" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => { setActive(label); setSidebarOpen(false) }}><Icon size={18} /><span>{label}</span></button>)}</nav><div className="sidebar-account"><div className="avatar">{initials}</div><div><strong>{companyName}</strong><span>{displayName} · {roleLabel}</span></div><ChevronDown size={15} aria-label="Perusahaan aktif" /><button className="mobile-drawer-logout" onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" type="button" aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={sidebarOpen} aria-controls="portal-navigation" onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="breadcrumb">Customer Portal <ChevronRight size={14} /><strong>{active}</strong></div><div className="topbar-actions"><button aria-label="Cari"><Search size={18} /></button><NotificationBell profileId={profile.id} onNavigate={onNavigate} /><div className="top-avatar">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content">
          <div className="page-heading"><div><p>PORTAL PELANGGAN · {companyName.toUpperCase()}</p><h1>{active === 'Beranda' ? <>Selamat datang kembali, <span>{displayName}</span></> : active}</h1></div></div>
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Beranda' && <>
            <section className="customer-kpis"><article><div className="metric-icon blue"><Package size={19} /></div><div><span>Layanan Aktif</span><strong>{companyServices.length} Paket</strong></div><small>{lastActiveUntil ? `Valid sampai ${new Date(`${lastActiveUntil}T00:00:00`).getFullYear()}` : 'Tidak ada layanan aktif'}</small></article><article><div className="metric-icon amber"><WalletCards size={19} /></div><div><span>Tagihan Belum Lunas</span><strong>{formatCurrency(outstandingTotal)}</strong></div><small className="warning">{outstandingInvoices.length} invoice</small></article><article><div className="metric-icon green"><TrendingUp size={19} /></div><div><span>Progres Implementasi</span><strong>{activeProject?.progress_percent ?? 0}%</strong></div><div className="progress"><i style={{ width: `${activeProject?.progress_percent ?? 0}%` }} /></div></article></section>
            <div className="customer-grid"><section className="panel project-panel"><div className="panel-head"><div><span>PROYEK AKTIF</span><h2>{activeProject?.name || 'Belum ada proyek'}</h2></div><button onClick={() => setActive('Proyek')}>Lihat Detail <ArrowRight size={14} /></button></div>{activeProject ? <><div className="project-status"><span className="status-pill in-progress">{activeProject.progress_percent}% selesai</span><strong>{activeProject.current_phase || 'Tahapan belum ditentukan'}</strong></div><div className="project-progress-layout"><div className="project-progress-ring" role="img" aria-label={`Progres proyek ${progressPercent}%`} style={{ '--progress': `${progressPercent * 3.6}deg` }}><div><strong>{progressPercent}%</strong><span>progres</span></div></div><div className="timeline">{activeProject.phases.length ? activeProject.phases.map(phase => <div className={phase.status === 'completed' ? 'done' : phase.status === 'in_progress' ? 'current' : ''} key={phase.id}><b>{phase.status === 'completed' ? <CircleCheck size={15} /> : phase.sort_order}</b><span>{phase.name}</span></div>) : <p className="business-inline-empty">Belum ada tahapan proyek.</p>}</div></div></> : <DashboardEmpty icon={BriefcaseBusiness}>Belum ada proyek aktif. Progres implementasi akan tampil setelah proyek dibuat.</DashboardEmpty>}
              <div className="approval-card">{pendingApproval ? <><div><Clock3 size={18} /><span><strong>Approval diperlukan</strong><small>{pendingApproval.title}</small></span></div><div className="approval-actions"><button disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'approved')}>{approvalBusyId === pendingApproval.id ? 'Menyimpan...' : 'Setujui'}</button><button className="approval-reject" disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'rejected')}>Tolak</button></div></> : <span className="business-inline-empty">Tidak ada approval yang perlu ditinjau.</span>}</div>
            </section>
              <section className="panel invoice-panel"><div className="panel-head"><div><span>BILLING</span><h2>Invoice terbaru</h2></div><button onClick={() => setActive('Billing')}>Semua <ArrowRight size={14} /></button></div><InvoiceRows invoices={companyInvoices.slice(0, 3)} /></section></div>
            <div className="customer-dashboard-lower">
              <section className="panel invoice-summary-panel"><div className="panel-head"><div><span>RINGKASAN TAGIHAN</span><h2>Status invoice</h2></div><button onClick={() => setActive('Billing')}>Lihat billing <ArrowRight size={14} /></button></div>
                {invoiceCount ? <><div className="invoice-status-bar" role="img" aria-label={`${paidInvoices} lunas, ${unpaidInvoices} belum lunas, ${pendingInvoices} menunggu verifikasi`}>{paidInvoices > 0 && <i className="paid" style={{ width: `${paidInvoices / invoiceCount * 100}%` }} />}{unpaidInvoices > 0 && <i className="unpaid" style={{ width: `${unpaidInvoices / invoiceCount * 100}%` }} />}{pendingInvoices > 0 && <i className="pending" style={{ width: `${pendingInvoices / invoiceCount * 100}%` }} />}</div><div className="invoice-status-legend"><span><i className="paid" />Lunas <b>{paidInvoices}</b></span><span><i className="unpaid" />Belum lunas <b>{unpaidInvoices}</b></span><span><i className="pending" />Menunggu <b>{pendingInvoices}</b></span></div></> : <DashboardEmpty icon={CircleDollarSign}>Belum ada invoice. Ringkasan tagihan akan muncul setelah invoice diterbitkan.</DashboardEmpty>}
              </section>
              <section className="panel quick-actions-panel"><div className="panel-head"><div><span>AKSES CEPAT</span><h2>Apa yang ingin Anda lakukan?</h2></div></div><div className="dashboard-quick-actions"><button onClick={() => onNavigate(`${portalPagePath(profile.role, 'Konsultasi')}?new=consultation`)}><MessageCircle size={18} /><span>Buat konsultasi</span><ArrowRight size={15} /></button><button onClick={() => onNavigate(`${portalPagePath(profile.role, 'Support')}?new=ticket`)}><TicketCheck size={18} /><span>Buat tiket</span><ArrowRight size={15} /></button><button disabled={!outstandingInvoices.length} onClick={() => outstandingInvoices[0] && onUploadProof(outstandingInvoices[0])}><Upload size={18} /><span>{outstandingInvoices.length ? 'Upload bukti bayar' : 'Tidak ada tagihan untuk dibayar'}</span><ArrowRight size={15} /></button></div></section>
            </div>
            <section className="panel customer-activity-panel"><div className="panel-head"><div><span>PEMBARUAN AKUN</span><h2>Aktivitas terbaru</h2></div><Activity size={18} /></div><ActivityFeed items={dashboardActivity} loading={activityLoading} error={activityError} emptyText="Aktivitas pesan, pembayaran, dan tiket akan muncul di sini." /></section>
          </>}
          {active === 'Billing' && <section className="panel data-panel"><div className="panel-head"><div><span>PEMBAYARAN</span><h2>Invoice perusahaan</h2></div><span>{companyInvoices.length} invoice</span></div><InvoiceTable invoices={companyInvoices} customer onUploadProof={onUploadProof} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} /></section>}
          {active === 'Support' && <SupportCenter profile={profile} role={profile.role} companyId={company?.id} selectedTicketId={supportTicketId} startCreating={new URLSearchParams(search).get('new') === 'ticket'} onNavigate={onNavigate} />}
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

function EmployeePortal({ businessData, businessLoading, businessError, adminDashboard, adminDashboardLoading, adminDashboardError, onRefreshAdminDashboard, paymentBusy, onRetry, company, roleLabel, displayName, initials, profile, unreadConsultationCount, onUnreadConsultationChange, onCreateProject, onCreateInvoice, onManageProject, onPaymentReview, onProofDownload, leave, onNavigate, path, search }) {
  const [active, navigateToSection, conversationId] = usePortalSection(path, search, profile.role, 'Dashboard', onNavigate)
  const [sidebarOpen, setSidebarOpen] = usePortalDrawer()
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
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
  const quotationsByStatus = quotationStatuses.map(status => {
    const quotations = businessData.quotations.filter(item => item.status === status.value)
    return {
      ...status,
      count: quotations.length,
      total: quotations.reduce((sum, quotation) => sum + Number(quotation.total || 0), 0),
    }
  })
  const quotationValueTotal = quotationsByStatus.reduce((sum, status) => sum + status.total, 0)
  const quotationStatusColors = ['#3978b6', '#4c8fc1', '#3b9a78', '#c86666', '#d19a48']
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
  const consultationDays = useMemo(() => {
    const countByDate = new Map((adminDashboard?.consultationActivity || []).map(item => [item.activity_date, Number(item.total || 0)]))
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    return Array.from({ length: 30 }, (_, index) => {
      const date = new Date(today.getTime() - (29 - index) * 86400000)
      const key = date.toISOString().slice(0, 10)
      return { date: key, total: countByDate.get(key) || 0 }
    })
  }, [adminDashboard?.consultationActivity])
  const maxConsultationsPerDay = Math.max(1, ...consultationDays.map(item => item.total))
  const unverifiedInvoices = businessData.invoices.filter(invoice => invoice.status === 'pending_verification')
  const supportStatuses = groupDashboardCounts(adminDashboard?.supportStatusPriority, 'status')
  const supportPriorities = groupDashboardCounts(adminDashboard?.supportStatusPriority, 'priority')

  return (
    <div className="portal-layout employee">
      {sidebarOpen && <button className="portal-drawer-overlay" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)} />}
      <aside id="portal-navigation" className={`portal-sidebar employee-sidebar ${sidebarOpen ? 'open' : ''}`}><Logo inverse /><button className="portal-drawer-close" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button><div className="sidebar-section">WORKSPACE</div><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => { setActive(label); setSidebarOpen(false) }}><Icon size={18} /><span>{label}</span></button>)}</nav><div className="sidebar-account dark"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>{roleLabel} · {company?.name || 'DSI'}</span></div><button onClick={leave} aria-label="Keluar"><LogOut size={16} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar employee-topbar"><button className="mobile-menu" type="button" aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={sidebarOpen} aria-controls="portal-navigation" onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button><button className="mobile-search-trigger" type="button" aria-label={searchOpen ? 'Tutup pencarian' : 'Buka pencarian'} aria-expanded={searchOpen} aria-controls="workspace-search" onClick={() => setSearchOpen(value => !value)}>{searchOpen ? <X size={18} /> : <Search size={18} />}</button><label className={`global-search ${searchOpen ? 'mobile-search-open' : ''}`}><Search size={17} /><input id="workspace-search" aria-label="Cari data" placeholder="Cari perusahaan, proyek, invoice..." value={query} onChange={onSearch} onKeyDown={event => { if (event.key === 'Escape') setSearchOpen(false) }} /><kbd>Ctrl K</kbd></label><div className="topbar-actions"><NotificationBell profileId={profile.id} onNavigate={onNavigate} onUnreadConsultationChange={onUnreadConsultationChange} /><div className="top-avatar navy">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content employee-content">
          <div className="page-heading"><div><p>{active === 'Dashboard' ? `${roleLabel.toUpperCase()} · DASHBOARD` : `WORKSPACE · ${active.toUpperCase()}`}</p><h1>{active === 'Dashboard' ? 'Ringkasan Bisnis' : active}</h1></div><div className="heading-actions">{active === 'Proyek' && canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />Buat proyek</button>}{active === 'Finance' && canCreateInvoice && <button className="primary-button" onClick={onCreateInvoice}><Plus size={15} />Buat invoice</button>}</div></div>
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Dashboard' && <>
            <section className="dashboard-welcome"><div className="welcome-mark"><TrendingUp size={23} /></div><div className="welcome-copy"><span>{dashboardDate} · IKHTISAR EKSEKUTIF</span><h2>Halo, {displayName}</h2><p>Pantau perusahaan, progres proyek, dan tindak lanjut bisnis dari satu tempat.</p></div><div className="welcome-actions">{canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />Buat proyek</button>}{canCreateInvoice && <button className="secondary-button" onClick={onCreateInvoice}><Plus size={15} />Buat invoice</button>}</div></section>
            {isAdmin ? adminDashboardLoading
              ? <DashboardSkeleton count={4} />
              : adminDashboardError
                ? <div className="dashboard-inline-error" role="alert">{adminDashboardError}<button className="table-action" onClick={onRefreshAdminDashboard}>Coba lagi</button></div>
                : <section className="employee-kpis admin-dashboard-kpis"><article><div><span>Konsultasi baru</span><strong>{adminDashboard?.newConsultationCount ?? 0}</strong><small className="up">Menunggu ditangani</small></div><MessageCircle size={21} /></article><article><div><span>Tiket terbuka</span><strong>{adminDashboard?.activeTicketCount ?? 0}</strong><small className="up">Belum selesai</small></div><TicketCheck size={21} /></article><article><div><span>Invoice unpaid / pending</span><strong>{['unpaid', 'overdue', 'pending_verification'].reduce((sum, status) => sum + statusTotal(adminDashboard?.invoiceStatus, status), 0)}</strong><small className="danger">Perlu ditindaklanjuti</small></div><WalletCards size={21} /></article><article><div><span>Proyek aktif</span><strong>{statusTotal(adminDashboard?.projectStatus, 'active') + statusTotal(adminDashboard?.projectStatus, 'on_hold')}</strong><small className="up">Aktif atau ditahan</small></div><BriefcaseBusiness size={21} /></article></section>
              : <section className="employee-kpis"><article><div><span>Perusahaan</span><strong>{businessData.companies.length}</strong><small className="up">Perusahaan aktif</small></div><Users size={21} /></article><article><div><span>Quotation terkirim</span><strong>{businessData.quotations.filter(quotation => quotation.status === 'sent').length}</strong><small className="up">Menunggu respons</small></div><FileText size={21} /></article><article><div><span>Proyek berjalan</span><strong>{activeProjects.length}</strong><small className="danger">{delayedProjects.length} melewati target</small></div><BriefcaseBusiness size={21} /></article><article><div><span>Outstanding</span><strong>{formatCurrency(outstandingTotal)}</strong><small className="up">{outstandingInvoices.length} invoice belum lunas</small></div><WalletCards size={21} /></article></section>}
            <div className="employee-grid"><section className="panel pipeline-panel"><div className="panel-head"><div><span>PROPOSAL & PENAWARAN</span><h2>Status quotation</h2></div><button onClick={() => setActive('Proposal')}>Lihat quotation <ArrowRight size={14} /></button></div><div className="pipeline-counts">{quotationsByStatus.map(({ value, label, count }) => <div key={value}><span>{label}</span><strong>{count}</strong></div>)}</div><div className="quotation-value-summary">
              <div className="quotation-value-heading"><span>Total nilai quotation</span><strong>{formatCurrency(quotationValueTotal)}</strong></div>
              {quotationValueTotal > 0
                ? <div className="quotation-value-bar" role="img" aria-label={`Nilai quotation total ${formatCurrency(quotationValueTotal)}`}>
                  {quotationsByStatus.map(({ value, label, total }, index) => total > 0 && <i key={value} title={`${label}: ${formatCurrency(total)}`} style={{ width: `${total / quotationValueTotal * 100}%`, background: quotationStatusColors[index] }} />)}
                </div>
                : <p className="quotation-value-empty">Belum ada nilai quotation.</p>}
              <div className="quotation-value-legend">{quotationsByStatus.map(({ value, label, total }, index) => <span key={value}><i style={{ background: quotationStatusColors[index] }} /><span>{label}</span><strong>{formatCurrency(total)}</strong></span>)}</div>
            </div></section>
              <section className="panel action-panel"><div className="panel-head"><div><span>PERLU PERHATIAN</span><h2>Tindak lanjut</h2></div><b>{pendingApprovals.length + pendingVerifications.length + delayedProjects.length}</b></div><div className="action-list"><article><div className="action-icon"><FileText size={17} /></div><div><strong>Approval proyek</strong><span>{pendingApprovals.length} menunggu keputusan</span></div><button onClick={() => setActive('Proyek')}>Buka</button></article><article><div className="action-icon amber"><WalletCards size={17} /></div><div><strong>Pembayaran perlu verifikasi</strong><span>{pendingVerifications.length} invoice</span></div><button onClick={() => setActive('Finance')}>Buka</button></article><article><div className="action-icon red"><BriefcaseBusiness size={17} /></div><div><strong>Proyek melewati target</strong><span>{delayedProjects.length} proyek</span></div><button onClick={() => setActive('Proyek')}>Buka</button></article>{isAdmin && <article><div className="action-icon green"><MessageCircle size={17} /></div><div><strong>Permintaan konsultasi baru</strong><span>{unreadConsultationCount} belum dibaca</span></div><button onClick={() => setActive('Konsultasi')}>Buka</button></article>}</div></section></div>
            <section className="panel data-panel"><div className="panel-head"><div><span>PROJECT DELIVERY</span><h2>Proyek terbaru</h2></div><button onClick={() => setActive('Proyek')}>Semua proyek <ArrowRight size={14} /></button></div><ProjectTable projects={businessData.projects.slice(0, 3)} canManage={canManageProject} onManage={onManageProject} /></section>
            {isAdmin && <section className="admin-dashboard-insights" aria-label="Analitik workspace">
              <div className="admin-dashboard-heading"><div><span>ANALITIK OPERASIONAL</span><h2>Ringkasan dari data workspace</h2></div><button className="table-action" onClick={onRefreshAdminDashboard}>Muat ulang</button></div>
              {adminDashboardLoading
                ? <DashboardSkeleton count={4} />
                : adminDashboardError
                  ? <div className="dashboard-inline-error" role="alert">{adminDashboardError}</div>
                  : <>
                    <div className="dashboard-chart-grid">
                      <StatusChart title="Proyek berdasarkan status" rows={adminDashboard?.projectStatus || []} labels={{ active: 'Aktif', on_hold: 'Ditahan', completed: 'Selesai', cancelled: 'Dibatalkan' }} colors={['#3978b6','#d19a48','#3b9a78','#a7b3c2']} />
                      <StatusChart title="Invoice berdasarkan status" rows={adminDashboard?.invoiceStatus || []} labels={{ unpaid: 'Belum dibayar', pending_verification: 'Menunggu verifikasi', paid: 'Lunas', overdue: 'Terlambat', cancelled: 'Dibatalkan' }} colors={['#3978b6','#d19a48','#3b9a78','#c86666','#a7b3c2']} />
                      <StatusChart title="Tiket berdasarkan status" rows={supportStatuses} labels={{ open: 'Baru', in_progress: 'Ditangani', waiting_customer: 'Menunggu pelanggan', resolved: 'Selesai', closed: 'Ditutup' }} colors={['#3978b6','#4c8fc1','#d19a48','#3b9a78','#a7b3c2']} />
                      <StatusChart title="Tiket berdasarkan prioritas" rows={supportPriorities} labels={{ low: 'Rendah', normal: 'Normal', high: 'Tinggi', urgent: 'Urgent' }} colors={['#7fa6c8','#4c8fc1','#d19a48','#c86666']} />
                    </div>
                    <article className="panel consultation-trend-card"><header><div><h3>Konsultasi dalam 30 hari terakhir</h3><span>Jumlah permintaan per hari</span></div><MessageCircle size={19} /></header>
                      {!consultationDays.some(item => item.total) ? <DashboardEmpty>Tidak ada permintaan konsultasi dalam 30 hari terakhir.</DashboardEmpty> : <><div className="consultation-trend-chart" role="img" aria-label="Grafik jumlah konsultasi per hari selama 30 hari terakhir">{consultationDays.map(item => <div key={item.date} title={`${item.date}: ${item.total}`}><i style={{ height: `${item.total ? Math.max(4, item.total / maxConsultationsPerDay * 100) : 0}%` }} /></div>)}</div><div className="consultation-trend-axis"><span>30 hari lalu</span><span>Hari ini</span></div></>}
                    </article>
                    <div className="admin-dashboard-lower">
                      <section className="panel admin-action-panel"><div className="panel-head"><div><span>TINDAKAN ADMIN</span><h2>Perlu tindakan</h2></div><Clock3 size={18} /></div>
                        <div className="admin-action-list">
                          <button onClick={() => setActive('Finance')}><span className="action-icon amber"><WalletCards size={17} /></span><span><strong>Verifikasi pembayaran</strong><small>{unverifiedInvoices.length} invoice menunggu verifikasi</small></span><ArrowRight size={16} /></button>
                          <button onClick={() => setActive('Support')}><span className="action-icon red"><TicketCheck size={17} /></span><span><strong>Tiket belum ditugaskan</strong><small>{adminDashboard?.unassignedTicketCount || 0} tiket aktif tanpa petugas</small></span><ArrowRight size={16} /></button>
                          <button onClick={() => setActive('Konsultasi')}><span className="action-icon green"><MessageCircle size={17} /></span><span><strong>Konsultasi belum dibaca</strong><small>{adminDashboard?.unreadConsultationCount || 0} notifikasi konsultasi belum dibaca</small></span><ArrowRight size={16} /></button>
                        </div>
                        {adminDashboard?.unassignedTickets?.length > 0 && <div className="unassigned-ticket-list"><strong>Tiket tanpa petugas</strong>{adminDashboard.unassignedTickets.map(ticket => <button key={ticket.id} onClick={() => onNavigate(`${portalPagePath(profile.role, 'Support')}?ticket=${encodeURIComponent(ticket.id)}`)}><span>{ticket.subject}</span><em>{ticket.priority}</em></button>)}</div>}
                      </section>
                      <section className="panel admin-activity-panel"><div className="panel-head"><div><span>JEJAK PERUBAHAN</span><h2>Aktivitas terbaru</h2></div><Activity size={18} /></div><ActivityFeed items={adminDashboard?.activity || []} loading={adminDashboardLoading} error={adminDashboardError} emptyText="Audit log dan notifikasi terbaru akan tampil di sini." /></section>
                    </div>
                  </>}
            </section>}
          </>}
          {active === 'CRM' && <section className="panel data-panel"><div className="panel-head"><div><span>CRM PERUSAHAAN</span><h2>{visibleCompanies.length} perusahaan</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={[{ value: 'active', label: 'Aktif' }, { value: 'inactive', label: 'Tidak aktif' }]} sortLabel={['Nama A–Z', 'Nama Z–A']} sortOrder={sortOrder} onSortChange={onSortOrder} /><CompanyTable companies={rowsForPage(visibleCompanies)} businessData={businessData} /><TablePagination page={pageForRows(visibleCompanies)} pageCount={pageCount(visibleCompanies)} onChange={setPage} total={visibleCompanies.length} /></section>}
          {active === 'Proposal' && <section className="panel data-panel"><div className="panel-head"><div><span>PROPOSAL & PENAWARAN</span><h2>{visibleQuotations.length} quotation</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={quotationStatuses} sortLabel={['Terlama', 'Terbaru']} sortOrder={sortOrder} onSortChange={onSortOrder} /><QuotationTable quotations={rowsForPage(visibleQuotations)} /><TablePagination page={pageForRows(visibleQuotations)} pageCount={pageCount(visibleQuotations)} onChange={setPage} total={visibleQuotations.length} /></section>}
          {active === 'Finance' && <section className="panel data-panel"><div className="panel-head"><div><span>FINANCE</span><h2>{visibleInvoices.length} invoice · {formatCurrency(outstandingTotal)} outstanding</h2></div></div><BusinessListControls status={statusFilter} onStatusChange={onStatusFilter} statuses={invoiceStatusOptions} sortLabel={['Jatuh tempo terdekat', 'Jatuh tempo terjauh']} sortOrder={sortOrder} onSortChange={onSortOrder} /><InvoiceTable invoices={rowsForPage(visibleInvoices)} canReviewPayments={profile.role === 'finance' || isAdmin} reviewBusyId={paymentBusy} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} /><TablePagination page={pageForRows(visibleInvoices)} pageCount={pageCount(visibleInvoices)} onChange={setPage} total={visibleInvoices.length} /></section>}
          {active === 'Support' && <SupportCenter profile={profile} role={profile.role} companyId={company?.id} selectedTicketId={new URLSearchParams(search).get('ticket') || ''} onNavigate={onNavigate} />}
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
  const [businessData, setBusinessData] = useState(emptyBusinessData)
  const [businessLoading, setBusinessLoading] = useState(true)
  const [businessError, setBusinessError] = useState('')
  const [dashboardActivity, setDashboardActivity] = useState([])
  const [customerActivityLoading, setCustomerActivityLoading] = useState(false)
  const [customerActivityError, setCustomerActivityError] = useState('')
  const [adminDashboard, setAdminDashboard] = useState(null)
  const [adminDashboardLoading, setAdminDashboardLoading] = useState(false)
  const [adminDashboardError, setAdminDashboardError] = useState('')
  const [businessDialog, setBusinessDialog] = useState(null)
  const [paymentInvoice, setPaymentInvoice] = useState(null)
  const [paymentBusy, setPaymentBusy] = useState('')
  const [approvalBusyId, setApprovalBusyId] = useState('')
  const [toast, setToast] = useState('')
  const [unreadConsultationCount, setUnreadConsultationCount] = useState(0)
  const customer = profile.role === 'customer'
  const displayName = profile.full_name || profile.email || 'Pengguna'
  const initials = getInitials(displayName)
  const companyId = company?.id
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin'
  const activityLoading = customerActivityLoading
  const activityError = profile.role === 'customer' && !companyId
    ? 'Akun customer belum terhubung ke perusahaan; aktivitas tidak dapat dimuat.'
    : customerActivityError

  const refreshAdminDashboard = useCallback(async () => {
    if (!isAdmin) return
    setAdminDashboardLoading(true)
    setAdminDashboardError('')
    try {
      setAdminDashboard(await loadAdminDashboardData(profile.id))
    } catch (loadError) {
      setAdminDashboardError(loadError?.message || 'Dashboard admin gagal dimuat dari Supabase.')
    } finally {
      setAdminDashboardLoading(false)
    }
  }, [isAdmin, profile.id])

  const updateUnreadConsultationCount = useCallback(count => {
    setUnreadConsultationCount(count)
    setAdminDashboard(current => current ? { ...current, unreadConsultationCount: count } : current)
  }, [])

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

  useEffect(() => {
    if (!isAdmin) return undefined
    const timer = window.setTimeout(() => { void refreshAdminDashboard() }, 0)
    return () => window.clearTimeout(timer)
  }, [isAdmin, refreshAdminDashboard])

  useEffect(() => {
    if (profile.role !== 'customer' || !companyId) return undefined
    let active = true
    const timer = window.setTimeout(async () => {
      setCustomerActivityLoading(true)
      setCustomerActivityError('')
      try {
        const activity = await loadCustomerDashboardActivity(companyId)
        if (active) setDashboardActivity(activity)
      } catch (loadError) {
        if (active) setCustomerActivityError(loadError?.message || 'Aktivitas dashboard gagal dimuat dari Supabase.')
      } finally {
        if (active) setCustomerActivityLoading(false)
      }
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [companyId, profile.role])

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
    await refreshAdminDashboard()
    notify('Data berhasil disimpan.')
  }
  const handleSubmitPayment = async payment => {
    if (!paymentInvoice) return
    setPaymentBusy(paymentInvoice.id)
    try {
      await submitPaymentProof({ invoice: paymentInvoice, ...payment })
      setPaymentInvoice(null)
      notify('Bukti pembayaran terkirim dan menunggu verifikasi Finance.')
      await refreshBusinessData()
    } finally {
      setPaymentBusy('')
    }
  }
  const handlePaymentReview = async (payment, decision) => {
    const notes = decision === 'rejected'
      ? window.prompt('Alasan penolakan (opsional):', '')
      : ''
    if (notes === null) return
    if (decision === 'verified' && !window.confirm('Verifikasi pembayaran ini dan tandai invoice sebagai lunas?')) return
    setPaymentBusy(payment.id)
    try {
      await reviewPayment(payment.id, decision, notes)
      notify(decision === 'verified' ? 'Pembayaran diverifikasi dan invoice ditandai lunas.' : 'Bukti ditolak; invoice dikembalikan ke belum dibayar.')
      await refreshBusinessData()
      await refreshAdminDashboard()
    } catch (reviewError) {
      notify(`Pembayaran gagal diproses: ${reviewError?.message || 'Terjadi kesalahan.'}`)
    } finally {
      setPaymentBusy('')
    }
  }
  const handleProofDownload = async path => {
    const popup = window.open('about:blank', '_blank')
    if (!popup) {
      notify('Izinkan pop-up untuk membuka bukti pembayaran.')
      return
    }
    popup.opener = null
    try {
      const signedUrl = await createPaymentProofUrl(path)
      popup.location.href = signedUrl
    } catch (downloadError) {
      popup.close()
      notify(`Bukti pembayaran gagal dibuka: ${downloadError?.message || 'Terjadi kesalahan.'}`)
    }
  }
  const leave = () => onSignOut()

  return <>
    {customer
      ? <CustomerPortal businessData={businessData} businessLoading={businessLoading} businessError={businessError} dashboardActivity={dashboardActivity} activityLoading={activityLoading} activityError={activityError} approvalBusyId={approvalBusyId} onRetry={() => void refreshBusinessData()} company={company} roleLabel={roleLabel} onUploadProof={setPaymentInvoice} onPaymentReview={handlePaymentReview} onProofDownload={handleProofDownload} onApprovalDecision={changeApprovalDecision} leave={leave} displayName={displayName} initials={initials} profile={profile} onNavigate={onNavigate} path={path} search={search} />
      : <EmployeePortal businessData={businessData} businessLoading={businessLoading} businessError={businessError} adminDashboard={adminDashboard} adminDashboardLoading={adminDashboardLoading} adminDashboardError={adminDashboardError} onRefreshAdminDashboard={() => void refreshAdminDashboard()} paymentBusy={paymentBusy} onRetry={() => void refreshBusinessData()} company={company} roleLabel={roleLabel} displayName={displayName} initials={initials} profile={profile} unreadConsultationCount={unreadConsultationCount} onUnreadConsultationChange={updateUnreadConsultationCount} onCreateProject={() => setBusinessDialog({ mode: 'create-project' })} onCreateInvoice={() => setBusinessDialog({ mode: 'create-invoice' })} onManageProject={project => setBusinessDialog({ mode: 'manage-project', project })} onPaymentReview={handlePaymentReview} onProofDownload={handleProofDownload} leave={leave} onNavigate={onNavigate} path={path} search={search} />}
    {businessDialog && <BusinessDataDialog mode={businessDialog.mode} project={businessDialog.project} businessData={businessData} profile={profile} onClose={() => setBusinessDialog(null)} onSaved={handleBusinessDialogSaved} />}
    {paymentInvoice && <PaymentProofDialog invoice={paymentInvoice} busy={paymentBusy === paymentInvoice.id} onClose={() => setPaymentInvoice(null)} onSubmit={handleSubmitPayment} />}
    {toast && <div className="toast-message" role="status"><CircleCheck size={17} />{toast}<button onClick={() => setToast('')} aria-label="Tutup notifikasi"><X size={15} /></button></div>}
    {logoutError && <div className="toast-message auth-error-toast" role="alert"><X size={17} />{logoutError}</div>}
  </>
}