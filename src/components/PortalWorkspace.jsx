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
import CustomerKnowledgeBase from './CustomerKnowledgeBase'
import {
  ConfirmDialog, DataTable, EmptyState, ErrorState, PageHeader, Skeleton, StatCard, StatusBadge, Toast,
} from './PortalUI'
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
  return <EmptyState icon={FileText} title={children} description="Data akan muncul di sini setelah tersedia." />
}

function BusinessLoadState({ loading, error, onRetry }) {
  if (loading) return <Skeleton rows={3} label="Memuat data bisnis" />
  if (error) return <ErrorState message={/failed to fetch|network|fetch/i.test(error) ? 'Gagal memuat data. Periksa koneksi lalu coba lagi.' : `Data bisnis gagal dimuat: ${error}`} onRetry={onRetry} />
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

function BusinessListControls({ status, onStatusChange, statuses, sortLabel, sortOrder, onSortChange, query, onQueryChange, searchPlaceholder = 'Cari data...' }) {
  return <div className="business-list-controls">
    {onQueryChange && <label className="business-search"><Search size={16} aria-hidden="true" /><input value={query} onChange={event => onQueryChange(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />{query && <button type="button" onClick={() => onQueryChange('')} aria-label="Hapus pencarian"><X size={15} /></button>}</label>}
    {statuses.length > 0 && <label>Filter status<select aria-label="Filter status" value={status} onChange={event => onStatusChange(event.target.value)}><option value="all">Semua status</option>{statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
    <label>Urutkan<select aria-label="Urutkan data" value={sortOrder} onChange={event => onSortChange(event.target.value)}><option value="asc">{sortLabel[0]}</option><option value="desc">{sortLabel[1]}</option></select></label>
  </div>
}

function FilterBar({ status, onStatusChange, statuses, sortLabel, sortOrder, onSortChange, query, onQueryChange, searchPlaceholder }) {
  return <div className="customer-filter-bar">
    <label className="customer-filter-search">
      <Search size={16} aria-hidden="true" />
      <input value={query} onChange={event => onQueryChange(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
      {query && <button type="button" onClick={() => onQueryChange('')} aria-label="Hapus pencarian"><X size={15} /></button>}
    </label>
    <label className="customer-filter-select">
      <select aria-label="Filter status" value={status} onChange={event => onStatusChange(event.target.value)}>
        <option value="all">Semua status</option>
        {statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
    <label className="customer-filter-select">
      <select aria-label="Urutkan data" value={sortOrder} onChange={event => onSortChange(event.target.value)}>
        <option value="asc">Urutkan: {sortLabel[0]}</option>
        <option value="desc">Urutkan: {sortLabel[1]}</option>
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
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

function InvoiceTable({ invoices, customer = false, canReviewPayments = false, reviewBusyId = '', onUploadProof, onReviewPayment, onDownloadProof }) {
  const [expandedInvoiceId, setExpandedInvoiceId] = useState('')
  if (!invoices.length) return <TableEmpty>Belum ada invoice</TableEmpty>
  const hasActions = customer || canReviewPayments
  return <DataTable label="Daftar invoice"><table><thead><tr><th>Nomor invoice</th>{!customer && <th>Perusahaan</th>}<th>Tanggal terbit</th><th>Jatuh tempo</th><th>Jumlah</th><th>Status</th><th>Detail</th>{hasActions && <th>Tindakan</th>}</tr></thead><tbody>{invoices.map(item => {
    const payments = item.payments || []
    const pendingPayment = payments.find(payment => payment.status === 'submitted')
    return <Fragment key={item.id}><tr><td data-label="Nomor invoice"><b>{item.number}</b></td>{!customer && <td data-label="Perusahaan">{item.company?.name || '—'}</td>}<td data-label="Tanggal terbit">{formatBusinessDate(item.issue_date)}</td><td data-label="Jatuh tempo">{formatBusinessDate(item.due_date)}</td><td data-label="Jumlah">{formatCurrency(item.total)}</td><td data-label="Status"><StatusBadge status={item.status} label={statusLabel(item.status)} /></td><td data-label="Detail"><button className="table-action" onClick={() => setExpandedInvoiceId(current => current === item.id ? '' : item.id)}>{expandedInvoiceId === item.id ? 'Tutup' : 'Rincian'}</button></td>{hasActions && <td data-label="Tindakan">{customer && ['unpaid', 'overdue'].includes(item.status) ? <button className="table-action" onClick={() => onUploadProof(item)}>Kirim bukti</button> : canReviewPayments && pendingPayment ? <button className="table-action" disabled={reviewBusyId === pendingPayment.id} onClick={() => onReviewPayment(pendingPayment, 'verified')}>{reviewBusyId === pendingPayment.id ? 'Menyimpan...' : 'Verifikasi'}</button> : '—'}</td>}</tr>{expandedInvoiceId === item.id && <tr className="table-detail-row"><td colSpan={customer ? 7 : hasActions ? 8 : 7}><div className="invoice-detail">{(item.items || []).length ? item.items.map(line => <div key={line.id}><span>{line.description} · {line.qty} × {formatCurrency(line.unit_price)}</span><strong>{formatCurrency(line.subtotal)}</strong></div>) : <span>Tidak ada rincian item.</span>}</div><div className="payment-history"><strong>Riwayat transaksi</strong>{payments.length ? payments.map(payment => <article key={payment.id}><div><span>{statusLabel(payment.status)} · {payment.method.replaceAll('_', ' ')} · {formatBusinessDate(payment.created_at)}</span><small>{payment.notes || (payment.verified_at ? `Diproses ${formatBusinessDate(payment.verified_at)}` : '')}</small></div><div className="row-actions"><button className="table-action" onClick={() => onDownloadProof(payment.proof_file_path)}>Bukti</button>{canReviewPayments && payment.status === 'submitted' && <><button className="table-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'verified')}>Verifikasi</button><button className="table-action danger-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'rejected')}>Tolak</button></>}</div></article>) : <span>Belum ada transaksi pembayaran.</span>}</div></td></tr>}</Fragment>
  })}</tbody></table></DataTable>
}

function ProjectTable({ projects, canManage = false, onManage }) {
  if (!projects.length) return <TableEmpty>Belum ada proyek</TableEmpty>
  const showManage = typeof canManage === 'function' ? canManage : () => canManage
  const hasManageColumn = projects.some(showManage)
  return <DataTable label="Daftar proyek"><table><thead><tr><th>Perusahaan</th><th>Nama proyek</th><th>Progress</th><th>Tahap</th><th>Target selesai</th><th>Status</th>{hasManageColumn && <th>Aksi</th>}</tr></thead><tbody>{projects.map(project => <tr key={project.id}><td data-label="Perusahaan"><b>{project.company?.name || '—'}</b></td><td data-label="Nama proyek">{project.name}</td><td data-label="Progress"><div className="table-progress"><i style={{ width: `${project.progress_percent}%` }} /><span>{project.progress_percent}%</span></div></td><td data-label="Tahap">{project.current_phase || '—'}</td><td data-label="Target selesai">{formatBusinessDate(project.target_date)}</td><td data-label="Status"><StatusBadge status={project.status} label={statusLabel(project.status)} /></td>{hasManageColumn && <td data-label="Aksi">{showManage(project) ? <button className="table-action" onClick={() => onManage(project)}>Kelola</button> : '—'}</td>}</tr>)}</tbody></table></DataTable>
}

function ServiceTable({ services }) {
  if (!services.length) return <TableEmpty>Belum ada layanan</TableEmpty>
  return <div className="service-card-grid">{services.map(service => {
    const expiresAt = service.active_until ? new Date(`${service.active_until}T00:00:00`) : null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const daysRemaining = expiresAt && !Number.isNaN(expiresAt.getTime())
      ? Math.ceil((expiresAt.getTime() - today.getTime()) / 86400000)
      : null
    const expiringSoon = service.status === 'active' && daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 30
    return <article className="service-card" key={service.id}>
      <div className="service-card-icon"><Package size={19} aria-hidden="true" /></div>
      <div className="service-card-title"><strong>{service.package_name}</strong><StatusBadge status={service.status} label={statusLabel(service.status)} /></div>
      <span className="service-card-expiry">Aktif sampai <strong className="service-card-date">{formatBusinessDate(service.active_until)}</strong></span>
      {expiringSoon && <span className="service-card-renewal"><Clock3 size={14} />Masa aktif berakhir dalam {daysRemaining} hari</span>}
    </article>
  })}</div>
}

function readableProjectPhase(name = '') {
  const phase = name.toLocaleLowerCase('id')
  if (phase.includes('discovery') || phase.includes('analisis')) return 'Analisis kebutuhan'
  if (phase.includes('design') || phase.includes('rancang')) return 'Rancangan solusi'
  if (phase.includes('development') || phase.includes('pengembangan')) return 'Pengerjaan sistem'
  if (phase.includes('uat') || phase.includes('testing') || phase.includes('uji')) return 'Uji coba bersama'
  if (phase.includes('go live') || phase.includes('live') || phase.includes('mulai digunakan')) return 'Mulai digunakan'
  return name || 'Tahap implementasi'
}

function projectPhaseDescription(name = '') {
  const phase = name.toLocaleLowerCase('id')
  if (phase.includes('discovery') || phase.includes('analisis')) return 'Tim memetakan alur kerja dan kebutuhan perusahaan.'
  if (phase.includes('design') || phase.includes('rancang')) return 'Rancangan alur dan data disiapkan bersama.'
  if (phase.includes('development') || phase.includes('pengembangan')) return 'Solusi disiapkan sesuai kebutuhan yang disepakati.'
  if (phase.includes('uat') || phase.includes('testing') || phase.includes('uji')) return 'Anda dapat mencoba hasil sebelum mulai digunakan.'
  if (phase.includes('go live') || phase.includes('live') || phase.includes('mulai digunakan')) return 'Solusi mulai digunakan dalam kegiatan harian.'
  return 'Tim menyelesaikan tahap ini dan menyiapkan langkah berikutnya.'
}

function CustomerProjectCards({ projects }) {
  if (!projects.length) return <EmptyState icon={BriefcaseBusiness} title="Belum ada proyek" description="Proyek implementasi akan tampil di sini setelah dimulai." />
  return <div className="customer-project-grid">{projects.map(project => {
    const progress = Math.max(0, Math.min(100, Number(project.progress_percent) || 0))
    return <article className="customer-project-card" key={project.id}>
      <header><span className="customer-project-icon"><BriefcaseBusiness size={19} /></span><StatusBadge status={project.status} label={statusLabel(project.status)} /></header>
      <h2>{project.name}</h2>
      <p>{project.company?.name || 'Proyek perusahaan Anda'}</p>
      <div className="customer-project-progress-label"><span>Progres saat ini</span><strong>{progress}%</strong></div>
      <div className="customer-project-progress"><i style={{ width: `${progress}%` }} /></div>
      <dl><div><dt>Tahap</dt><dd>{readableProjectPhase(project.current_phase)}</dd></div><div><dt>Target selesai</dt><dd>{formatBusinessDate(project.target_date)}</dd></div></dl>
    </article>
  })}</div>
}

function CustomerContractCards({ contracts }) {
  if (!contracts.length) return <EmptyState icon={FileText} title="Belum ada kontrak" description="Dokumen kerja sama akan muncul di sini saat tersedia." />
  return <div className="customer-contract-list">{contracts.map(contract => <article className="customer-contract-card" key={contract.id}>
    <span className="customer-contract-icon"><FileText size={21} /></span>
    <div className="customer-contract-copy"><span>{contract.number}</span><h2>{contract.title}</h2><p>Berlaku {formatBusinessDate(contract.start_date)} – {formatBusinessDate(contract.end_date)}</p></div>
    <StatusBadge status={contract.status} label={statusLabel(contract.status)} />
    {contract.file_path && <span className="customer-contract-file">Dokumen tersedia</span>}
  </article>)}</div>
}

function QuotationTable({ quotations }) {
  if (!quotations.length) return <TableEmpty>Belum ada quotation</TableEmpty>
  return <DataTable label="Daftar quotation"><table><thead><tr><th>Nomor</th><th>Perusahaan</th><th>Judul</th><th>Nilai</th><th>Berlaku sampai</th><th>Status</th></tr></thead><tbody>{quotations.map(quotation => <tr key={quotation.id}><td data-label="Nomor"><b>{quotation.number}</b></td><td data-label="Perusahaan">{quotation.company?.name || '—'}</td><td data-label="Judul">{quotation.title}</td><td data-label="Nilai">{formatCurrency(quotation.total)}</td><td data-label="Berlaku sampai">{formatBusinessDate(quotation.valid_until)}</td><td data-label="Status"><StatusBadge status={quotation.status} label={statusLabel(quotation.status)} /></td></tr>)}</tbody></table></DataTable>
}

function ApprovalTable({ approvals, projects }) {
  if (!approvals.length) return <TableEmpty>Belum ada approval proyek</TableEmpty>
  const projectNames = new Map(projects.map(project => [project.id, project.name]))
  return <DataTable label="Riwayat persetujuan"><table><thead><tr><th>Approval</th><th>Proyek</th><th>Diminta</th><th>Status</th><th>Diputuskan</th></tr></thead><tbody>{approvals.map(approval => <tr key={approval.id}><td data-label="Approval"><b>{approval.title}</b><small className="cell-subtitle">{approval.description}</small></td><td data-label="Proyek">{projectNames.get(approval.project_id) || '—'}</td><td data-label="Diminta">{formatBusinessDate(approval.requested_at)}</td><td data-label="Status"><StatusBadge status={approval.status} label={statusLabel(approval.status)} /></td><td data-label="Diputuskan">{approval.decided_at ? formatBusinessDate(approval.decided_at) : '—'}</td></tr>)}</tbody></table></DataTable>
}

function CompanyTable({ companies, businessData }) {
  const [expandedCompanyId, setExpandedCompanyId] = useState('')
  if (!companies.length) return <TableEmpty>Belum ada perusahaan</TableEmpty>
  return <DataTable label="Daftar perusahaan"><table><thead><tr><th>Nama perusahaan</th><th>Kode</th><th>Status</th><th>Layanan</th><th>Proyek</th><th>Invoice</th><th>Detail</th></tr></thead><tbody>{companies.map(item => {
    const companyServices = businessData.services.filter(service => service.company_id === item.id)
    const companyProjects = businessData.projects.filter(project => project.company_id === item.id)
    const companyInvoices = businessData.invoices.filter(invoice => invoice.company_id === item.id)
    return <Fragment key={item.id}><tr><td data-label="Nama perusahaan"><b>{item.name}</b></td><td data-label="Kode">{item.code}</td><td data-label="Status"><StatusBadge status={item.is_active ? 'active' : 'inactive'} label={item.is_active ? 'Aktif' : 'Tidak aktif'} /></td><td data-label="Layanan">{companyServices.length}</td><td data-label="Proyek">{companyProjects.length}</td><td data-label="Invoice">{companyInvoices.length}</td><td data-label="Detail"><button className="table-action" onClick={() => setExpandedCompanyId(current => current === item.id ? '' : item.id)}>{expandedCompanyId === item.id ? 'Tutup' : 'Lihat'}</button></td></tr>{expandedCompanyId === item.id && <tr className="table-detail-row"><td colSpan="7"><div className="company-detail"><section><strong>Layanan</strong>{companyServices.length ? companyServices.map(service => <span key={service.id}>{service.package_name} · {statusLabel(service.status)}</span>) : <span>Tidak ada layanan.</span>}</section><section><strong>Proyek</strong>{companyProjects.length ? companyProjects.map(project => <span key={project.id}>{project.name} · {project.progress_percent}%</span>) : <span>Tidak ada proyek.</span>}</section><section><strong>Invoice</strong>{companyInvoices.length ? companyInvoices.map(invoice => <span key={invoice.id}>{invoice.number} · {formatCurrency(invoice.total)} · {statusLabel(invoice.status)}</span>) : <span>Tidak ada invoice.</span>}</section></div></td></tr>}</Fragment>
  })}</tbody></table></DataTable>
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
  const [listQuery, setListQuery] = useState('')
  const [listStatus, setListStatus] = useState('all')
  const [listSortOrder, setListSortOrder] = useState('asc')
  const [approvalToReject, setApprovalToReject] = useState(null)
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false)
  const [globalSearchQuery, setGlobalSearchQuery] = useState('')
  const companyName = company?.name || 'Perusahaan belum terhubung'
  const companyInvoices = businessData.invoices
  const companyProjects = businessData.projects
  const companyServices = businessData.services.filter(service => service.status === 'active')
  const activeProject = companyProjects.find(project => !['completed', 'cancelled'].includes(project.status)) || companyProjects[0]
  const pendingApproval = businessData.approvals.find(item => item.status === 'pending')
  const outstandingInvoices = companyInvoices.filter(isOutstandingInvoice)
  const overdueInvoices = companyInvoices.filter(invoice => invoice.status === 'overdue' || (
    invoice.status === 'unpaid' && invoice.due_date && invoice.due_date < currentDate
  ))
  const latestTicketReply = dashboardActivity.find(item => item.kind === 'ticket')
  const payableInvoices = companyInvoices.filter(invoice => ['unpaid', 'overdue'].includes(invoice.status))
  const outstandingTotal = outstandingInvoices.reduce((total, invoice) => total + Number(invoice.total), 0)
  const progressPercent = Math.max(0, Math.min(100, activeProject?.progress_percent || 0))
  const navGroups = [
    { label: 'UTAMA', items: [[LayoutDashboard, 'Beranda'], [BriefcaseBusiness, 'Layanan'], [TrendingUp, 'Proyek']] },
    { label: 'KEUANGAN', items: [[WalletCards, 'Billing'], [FileText, 'Kontrak']] },
    { label: 'BANTUAN', items: [[CalendarDays, 'Konsultasi'], [TicketCheck, 'Support'], [Package, 'Knowledge Base']] },
  ]
  const supportTicketId = new URLSearchParams(search).get('ticket') || ''
  const navigateToSection = section => {
    setActive(section)
    setListQuery('')
    setListStatus('all')
    setListSortOrder('asc')
  }
  const invoiceStatusOptions = [...new Set(companyInvoices.map(invoice => invoice.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))
  const projectStatusOptions = [...new Set(companyProjects.map(project => project.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))
  const serviceStatusOptions = [...new Set(businessData.services.map(service => service.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))
  const contractStatusOptions = [...new Set(businessData.contracts.map(contract => contract.status))]
    .map(status => ({ value: status, label: statusLabel(status) }))
  const visibleInvoices = filterBusinessRows(companyInvoices, listQuery, listStatus,
    item => `${item.number} ${item.status}`, item => item.status, item => item.due_date || item.number, listSortOrder)
  const visibleProjects = filterBusinessRows(companyProjects, listQuery, listStatus,
    item => `${item.name} ${item.current_phase || ''} ${item.status}`, item => item.status, item => item.target_date || item.name, listSortOrder)
  const visibleServices = filterBusinessRows(businessData.services, listQuery, listStatus,
    item => `${item.package_name} ${item.status}`, item => item.status, item => item.active_until || item.package_name, listSortOrder)
  const visibleContracts = filterBusinessRows(businessData.contracts, listQuery, listStatus,
    item => `${item.number} ${item.title} ${item.status}`, item => item.status, item => item.end_date || item.number, listSortOrder)
  const normalizedGlobalSearch = globalSearchQuery.trim().toLocaleLowerCase('id')
  const globalSearchResults = normalizedGlobalSearch ? [
    ...businessData.services.map(item => ({ section: 'Layanan', title: item.package_name, detail: statusLabel(item.status) })),
    ...companyInvoices.map(item => ({ section: 'Billing', title: item.number, detail: `${formatCurrency(item.total)} · ${statusLabel(item.status)}` })),
    ...businessData.contracts.map(item => ({ section: 'Kontrak', title: `${item.number} · ${item.title}`, detail: statusLabel(item.status) })),
    ...companyProjects.map(item => ({ section: 'Proyek', title: item.name, detail: `${item.progress_percent}% · ${statusLabel(item.status)}` })),
  ].filter(item => `${item.title} ${item.detail}`.toLocaleLowerCase('id').includes(normalizedGlobalSearch)).slice(0, 6) : []
  const pageDescriptions = {
    Beranda: 'Lihat hal penting yang perlu ditindaklanjuti dan perkembangan akun Anda.',
    Layanan: 'Periksa paket layanan perusahaan dan masa aktifnya.',
    Kontrak: 'Lihat status dan masa berlaku dokumen kerja sama.',
    Billing: 'Pantau tagihan, kirim bukti pembayaran, dan lihat riwayat invoice.',
    Proyek: 'Pantau progres implementasi dan tahap pekerjaan.',
    Konsultasi: 'Ajukan pertanyaan dan ikuti balasan tim kami di sini.',
    Support: 'Laporkan kendala dan pantau pembaruan tiket Anda.',
    'Knowledge Base': 'Cari panduan singkat untuk menggunakan portal.',
  }
  const newConsultation = () => onNavigate(`${portalPagePath(profile.role, 'Konsultasi')}?new=consultation`)
  const pageAction = ['Layanan', 'Kontrak', 'Proyek'].includes(active)
    ? <button className="primary-button" onClick={newConsultation}><MessageCircle size={16} />Ajukan konsultasi</button>
    : null

  return (
    <div className="portal-layout customer">
      {sidebarOpen && <button className="portal-drawer-overlay" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)} />}
      <aside id="portal-navigation" className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`}><Logo /><button className="portal-drawer-close" type="button" aria-label="Tutup menu" onClick={() => setSidebarOpen(false)}><X size={20} /></button><nav className="customer-nav">{navGroups.map(group => <div className="customer-nav-group" key={group.label}><span>{group.label}</span>{group.items.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} aria-current={active === label ? 'page' : undefined} onClick={() => { navigateToSection(label); setSidebarOpen(false) }}><Icon size={18} /><span>{label}</span>{label === 'Billing' && overdueInvoices.length > 0 && <b className="sidebar-count" aria-label={`${overdueInvoices.length} tagihan jatuh tempo`}>{overdueInvoices.length}</b>}</button>)}</div>)}</nav><div className="sidebar-account"><div className="avatar">{initials}</div><div><strong>{companyName}</strong><span>{displayName} · {roleLabel}</span></div><ChevronDown size={15} aria-label="Perusahaan aktif" /><button className="mobile-drawer-logout" onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" type="button" aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={sidebarOpen} aria-controls="portal-navigation" onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="topbar-context"><strong>{companyName}</strong><span>{active}</span></div><div className="topbar-actions"><button aria-label={globalSearchOpen ? 'Tutup pencarian' : 'Cari data perusahaan'} aria-expanded={globalSearchOpen} onClick={() => { setGlobalSearchOpen(value => !value); setGlobalSearchQuery('') }}>{globalSearchOpen ? <X size={18} /> : <Search size={18} />}</button><NotificationBell profileId={profile.id} onNavigate={onNavigate} /><div className="top-avatar">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div>
          {globalSearchOpen && <div className="customer-global-search"><Search size={17} aria-hidden="true" /><input autoFocus value={globalSearchQuery} onChange={event => setGlobalSearchQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setGlobalSearchOpen(false) }} placeholder="Cari invoice, proyek, layanan, kontrak..." aria-label="Cari data perusahaan" />{globalSearchQuery && <div className="customer-global-search-results">{globalSearchResults.length ? globalSearchResults.map((item, index) => <button key={`${item.section}-${item.title}-${index}`} onClick={() => { setActive(item.section); setListQuery(globalSearchQuery); setListStatus('all'); setListSortOrder('asc'); setGlobalSearchOpen(false) }}><span><strong>{item.title}</strong><small>{item.section} · {item.detail}</small></span><ChevronRight size={16} /></button>) : <p>Tidak ada hasil yang cocok.</p>}</div>}</div>}
        </header>
        <div className="portal-content">
          <PageHeader eyebrow={`PORTAL PELANGGAN · ${companyName}`} title={active === 'Beranda' ? `Selamat datang, ${displayName}` : active} description={pageDescriptions[active]} breadcrumb={active === 'Beranda' ? ['Beranda'] : ['Beranda', active]} actions={pageAction} />
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Beranda' && <>
            <section className="customer-action-center" aria-labelledby="customer-action-heading">
              <header><span className="customer-action-mark"><Clock3 size={22} /></span><div><span>RINGKASAN HARI INI</span><h2 id="customer-action-heading">Perlu tindakan Anda</h2><p>Hal penting yang bisa Anda selesaikan sekarang.</p></div><strong>{overdueInvoices.length + Number(Boolean(pendingApproval)) + Number(Boolean(latestTicketReply))}</strong></header>
              {overdueInvoices.length > 0 && <div className="customer-action-list">{overdueInvoices.slice(0, 3).map(invoice => <article key={invoice.id}>
                <span className="customer-action-type overdue"><WalletCards size={18} /></span><div><strong>Tagihan jatuh tempo</strong><p>{invoice.number} · {formatCurrency(invoice.total)} · jatuh tempo {formatBusinessDate(invoice.due_date)}</p></div>
                <button className="primary-button" onClick={() => onUploadProof(invoice)}><Upload size={15} />Kirim bukti</button>
              </article>)}</div>}
              {pendingApproval && <article className="customer-action-item">
                <span className="customer-action-type approval"><FileText size={18} /></span><div><strong>Persetujuan proyek menunggu</strong><p>{pendingApproval.title}</p></div>
                <div className="customer-action-buttons"><button className="primary-button" disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'approved')}>{approvalBusyId === pendingApproval.id ? 'Menyimpan...' : 'Setujui'}</button><button className="customer-action-reject" disabled={Boolean(approvalBusyId)} onClick={() => setApprovalToReject(pendingApproval)}>Tolak</button></div>
              </article>}
              {latestTicketReply && <article className="customer-action-item">
                <span className="customer-action-type reply"><MessageCircle size={18} /></span><div><strong>Balasan tiket support terbaru</strong><p>{latestTicketReply.detail}</p></div>
                <button className="customer-action-secondary" onClick={() => navigateToSection('Support')}>Lihat tiket <ArrowRight size={15} /></button>
              </article>}
              {!overdueInvoices.length && !pendingApproval && !latestTicketReply && activityLoading && <Skeleton rows={2} label="Memeriksa pembaruan akun" />}
              {!overdueInvoices.length && !pendingApproval && !latestTicketReply && !activityLoading && <div className="customer-all-clear"><span><CircleCheck size={24} /></span><div><strong>Semua beres</strong><p>Saat ini tidak ada tagihan jatuh tempo, persetujuan, atau balasan tiket yang perlu ditindaklanjuti.</p></div></div>}
            </section>
            <section className="customer-kpis">
              <StatCard icon={Package} label="Layanan aktif" value={`${companyServices.length}`} detail="Paket layanan" onClick={() => navigateToSection('Layanan')} />
              <StatCard icon={WalletCards} label="Tagihan belum lunas" value={`${outstandingInvoices.length}`} detail={formatCurrency(outstandingTotal)} tone="amber" onClick={() => navigateToSection('Billing')} />
              <StatCard icon={TrendingUp} label="Proyek berjalan" value={`${activeProject ? 1 : 0}`} detail={`${progressPercent}% progres`} progress={progressPercent} tone="green" onClick={() => navigateToSection('Proyek')} />
            </section>
            <section className="customer-project-feature">
              <header><div><span>PERJALANAN IMPLEMENTASI</span><h2>{activeProject?.name || 'Proyek Anda'}</h2><p>{activeProject ? `${progressPercent}% selesai · ${readableProjectPhase(activeProject.current_phase)}` : 'Tahapan proyek akan tampil setelah proyek dimulai.'}</p></div><button className="customer-link-button" onClick={() => navigateToSection('Proyek')}>Semua proyek <ArrowRight size={16} /></button></header>
              {activeProject && activeProject.phases.length > 0
                ? <div className="customer-project-stepper" aria-label={`Progres proyek ${progressPercent}%`}>
                  {activeProject.phases.map((phase, index) => <article className={`customer-phase-step ${phase.status === 'completed' ? 'completed' : phase.status === 'in_progress' ? 'current' : ''}`} key={phase.id}>
                    <span className="customer-phase-marker">{phase.status === 'completed' ? <CircleCheck size={20} /> : <b>{String(index + 1).padStart(2, '0')}</b>}</span><span className="customer-phase-line" />
                    <div><small>{phase.status === 'completed' ? 'SELESAI' : phase.status === 'in_progress' ? 'SEDANG BERJALAN' : 'BERIKUTNYA'}</small><h3>{readableProjectPhase(phase.name)}</h3><p>{projectPhaseDescription(phase.name)}</p></div>
                  </article>)}
                </div>
                : <EmptyState icon={BriefcaseBusiness} title={activeProject ? 'Tahapan belum tersedia' : 'Belum ada proyek aktif'} description={activeProject ? 'Tim proyek akan menambahkan tahapan implementasi.' : 'Progres implementasi akan tampil saat proyek dibuat.'} />}
            </section>
            <details className="customer-activity-disclosure">
              <summary><span><Activity size={18} />Aktivitas terbaru</span><ChevronDown size={17} /></summary>
              <ActivityFeed items={dashboardActivity} loading={activityLoading} error={activityError} emptyText="Aktivitas pesan, pembayaran, dan tiket akan muncul di sini." />
            </details>
          </>}
          {active === 'Billing' && <section className="customer-billing-page">
            <section className="billing-hero">
              <div><span>TAGIHAN PERUSAHAAN</span><h2>{formatCurrency(payableInvoices.reduce((total, invoice) => total + Number(invoice.total), 0))}</h2><p>{payableInvoices.length ? `${payableInvoices.length} invoice perlu dibayar` : 'Tidak ada pembayaran yang perlu dilakukan saat ini.'}</p></div>
              <span className="billing-hero-icon"><WalletCards size={27} /></span>
              {payableInvoices.length > 0 && <button className="primary-button" onClick={() => onUploadProof(payableInvoices[0])}><Upload size={16} />Kirim bukti pembayaran</button>}
            </section>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nomor invoice..." status={listStatus} onStatusChange={setListStatus} statuses={invoiceStatusOptions} sortLabel={['Jatuh tempo terdekat', 'Jatuh tempo terjauh']} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <section className="billing-section">
              <header><div><span>LANGKAH BERIKUTNYA</span><h2>Perlu dibayar</h2></div><strong>{visibleInvoices.filter(isOutstandingInvoice).length}</strong></header>
              <InvoiceTable invoices={visibleInvoices.filter(isOutstandingInvoice)} customer onUploadProof={onUploadProof} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} />
            </section>
            <section className="billing-section history">
              <header><div><span>ARSIP</span><h2>Riwayat pembayaran</h2></div><strong>{visibleInvoices.filter(invoice => !isOutstandingInvoice(invoice)).length}</strong></header>
              <InvoiceTable invoices={visibleInvoices.filter(invoice => !isOutstandingInvoice(invoice))} customer onUploadProof={onUploadProof} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} />
            </section>
          </section>}
          {active === 'Support' && <section className="customer-conversation-page support-page"><div className="conversation-welcome support-welcome"><span><TicketCheck size={23} /></span><div><small>PUSAT BANTUAN</small><h2>Ceritakan kendala Anda</h2><p>Tim support akan membalas melalui percakapan tiket ini.</p></div><button className="primary-button" onClick={() => onNavigate(`${portalPagePath(profile.role, 'Support')}?new=ticket`)}><Plus size={15} />Buat tiket</button></div><SupportCenter profile={profile} role={profile.role} companyId={company?.id} selectedTicketId={supportTicketId} startCreating={new URLSearchParams(search).get('new') === 'ticket'} onNavigate={onNavigate} /></section>}
          {active === 'Proyek' && <section className="customer-projects-page">
            <div className="customer-page-summary project-summary"><span><TrendingUp size={21} /></span><div><strong>{visibleProjects.length} proyek</strong><small>Progres dan tahapan implementasi perusahaan Anda.</small></div><b>{visibleProjects.filter(project => !['completed', 'cancelled'].includes(project.status)).length} berjalan</b></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nama proyek..." status={listStatus} onStatusChange={setListStatus} statuses={projectStatusOptions} sortLabel={['Target terdekat', 'Target terjauh']} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <CustomerProjectCards projects={visibleProjects} />
          </section>}
          {active === 'Layanan' && <section className="customer-services-page">
            <div className="service-overview"><div className="service-overview-mark"><Package size={23} /></div><div><span>PAKET PERUSAHAAN</span><h2>{companyServices.length} layanan aktif</h2><p>Lihat masa aktif dan status semua layanan Anda.</p></div><button className="secondary-button" onClick={newConsultation}><MessageCircle size={16} />Tanya tentang layanan</button></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nama layanan..." status={listStatus} onStatusChange={setListStatus} statuses={serviceStatusOptions} sortLabel={['Masa aktif terdekat', 'Masa aktif terjauh']} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <ServiceTable services={visibleServices} />
          </section>}
          {active === 'Kontrak' && <section className="customer-contracts-page">
            <div className="contract-summary"><span className="contract-summary-icon"><FileText size={23} /></span><div><span>DOKUMEN KERJA SAMA</span><h2>{visibleContracts.length} kontrak</h2><p>Simpan informasi masa berlaku dan status kontrak perusahaan di satu tempat.</p></div><span className="contract-summary-count">{visibleContracts.filter(contract => contract.status === 'active').length}<small>aktif</small></span></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nomor atau judul kontrak..." status={listStatus} onStatusChange={setListStatus} statuses={contractStatusOptions} sortLabel={['Berakhir paling awal', 'Berakhir paling akhir']} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <CustomerContractCards contracts={visibleContracts} />
          </section>}
          {active === 'Konsultasi' && <section className="customer-conversation-page consultation-page"><div className="conversation-welcome consultation-welcome"><span><MessageCircle size={23} /></span><div><small>KONSULTASI LANGSUNG</small><h2>Diskusikan kebutuhan Anda</h2><p>Ajukan pertanyaan, pilih jadwal, dan lanjutkan percakapan di portal.</p></div></div><ConsultationCenter profile={profile} role="customer" search={search} conversationId={conversationId} onNavigate={onNavigate} /></section>}
          {active === 'Knowledge Base' && <CustomerKnowledgeBase onNavigate={section => section === 'Konsultasi' ? newConsultation() : navigateToSection(section)} />}
        </div>
      </main>
      {approvalToReject && <ConfirmDialog title="Tolak persetujuan ini?" description={`Penolakan untuk “${approvalToReject.title}” akan tercatat dan proyek tidak dapat melanjutkan langkah ini sampai ada tindak lanjut.`} confirmLabel="Tolak persetujuan" busy={Boolean(approvalBusyId)} onCancel={() => setApprovalToReject(null)} onConfirm={async () => { await onApprovalDecision(approvalToReject.id, 'rejected'); setApprovalToReject(null) }} />}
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
          <PageHeader eyebrow={active === 'Dashboard' ? `${roleLabel.toUpperCase()} · DASHBOARD` : `WORKSPACE · ${active.toUpperCase()}`} title={active === 'Dashboard' ? 'Ringkasan Bisnis' : active} description={active === 'Dashboard' ? 'Pantau pekerjaan dan tindak lanjut tim dari satu tempat.' : `Kelola dan pantau data ${active.toLocaleLowerCase('id')} workspace.`} breadcrumb={['Workspace', active]} actions={<div className="heading-actions">{active === 'Proyek' && canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />Buat proyek</button>}{active === 'Finance' && canCreateInvoice && <button className="primary-button" onClick={onCreateInvoice}><Plus size={15} />Buat invoice</button>}</div>} />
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
    {toast && <Toast onClose={() => setToast('')}>{toast}</Toast>}
    {logoutError && <Toast type="error">{logoutError}</Toast>}
  </>
}