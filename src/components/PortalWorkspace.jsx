import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  ConfirmDialog, DataTable, EmptyState, ErrorState, FilterBar, PageHeader, Skeleton, StatusBadge, Toast,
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
import { formatCurrencyForLanguage, formatDateForLanguage, translateCurrent, useI18n, LanguageSwitcher } from '../i18n.jsx'
import { ThemeToggle } from '../context/ThemeContext.jsx'

const currentDate = new Date().toISOString().slice(0, 10)
const t = translateCurrent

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
  return formatCurrencyForLanguage(value)
}

function formatBusinessDate(value) {
  if (!value) return '—'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return formatDateForLanguage(date, { day: '2-digit', month: 'short', year: 'numeric' })
}

function statusLabel(status) {
  const label = ({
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
  return t(label)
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
  return <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label={t('esikatERP by DSI')}><div className="brand-mark"><span /></div><div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div></div>
}

function TableEmpty({ children }) {
  return <EmptyState icon={FileText} title={t(children)} description={t('Data akan muncul di sini setelah tersedia.')} />
}

function BusinessLoadState({ loading, error, onRetry }) {
  if (loading) return <Skeleton rows={3} label={t('Memuat data bisnis')} />
  if (error) return <ErrorState message={/failed to fetch|network|fetch/i.test(error) ? t('Gagal memuat data. Periksa koneksi lalu coba lagi.') : `${t('Data bisnis gagal dimuat:')} ${error}`} onRetry={onRetry} />
  return null
}

function DashboardSkeleton({ count = 3 }) {
  return <div className="dashboard-skeleton-grid" role="status" aria-label={t('Memuat ringkasan dashboard')}>
    {Array.from({ length: count }, (_, index) => <div className="dashboard-skeleton" key={index}><i /><i /><i /></div>)}
  </div>
}

function DashboardEmpty({ icon: Icon = Inbox, children }) {
  return <div className="dashboard-empty"><Icon size={22} /><span>{t(children)}</span></div>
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
    <header><h3>{t(title)}</h3><span>{total.toLocaleString()} {t('total')}</span></header>
    {!total
      ? <DashboardEmpty>Tidak ada data untuk ditampilkan.</DashboardEmpty>
      : <div className="dashboard-bars">{rows.map((row, index) => {
        const label = t(labels[row.status] || labels[row.priority] || row.status || row.priority)
        const value = Number(row.total || 0)
        return <div className="dashboard-bar-row" key={`${row.status || ''}-${row.priority || ''}`}>
          <span>{label}</span><div><i style={{ width: `${Math.max(3, value / total * 100)}%`, background: colors[index % colors.length] }} /></div><strong>{value.toLocaleString('id-ID')}</strong>
        </div>
      })}</div>}
  </article>
}

function ActivityFeed({ items, loading, error, emptyText = 'Belum ada aktivitas terbaru.' }) {
  if (loading) return <DashboardSkeleton count={1} />
  if (error) return <div className="dashboard-inline-error" role="alert">{t(error)}</div>
  if (!items.length) return <DashboardEmpty icon={Activity}>{t(emptyText)}</DashboardEmpty>
  return <div className="dashboard-activity-list">{items.map(item => <article key={item.id}>
    <span className={`activity-icon ${item.kind || ''}`}>{item.kind === 'payment' ? <CircleDollarSign size={16} /> : item.kind === 'ticket' ? <TicketCheck size={16} /> : item.kind === 'message' ? <MessageCircle size={16} /> : item.kind === 'audit' ? <ShieldCheck size={16} /> : <Activity size={16} />}</span>
    <div><strong>{t(item.title)}</strong><p>{t(item.detail)}</p></div>
    <time dateTime={item.createdAt}>{formatDateForLanguage(item.createdAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
  </article>)}</div>
}

const superAdminPermissionRows = [
  { label: 'Membuat dan mengelola proyek', roles: ['super_admin', 'admin', 'project_manager'] },
  { label: 'Membuat invoice', roles: ['super_admin', 'admin', 'finance'] },
  { label: 'Memverifikasi pembayaran', roles: ['super_admin', 'admin', 'finance'] },
  { label: 'Menangani tiket support', roles: ['super_admin', 'admin', 'technical_support'] },
]

function displayRole(role) {
  const label = ({
    super_admin: 'Super Admin',
    admin: 'Admin',
    finance: 'Finance',
    project_manager: 'Project Manager',
    technical_support: 'Technical Support',
  })[role] || role.replaceAll('_', ' ')
  return t(label)
}

function SuperAdminPanel({ businessData, adminDashboard, loading, error, onRetry }) {
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('asc')
  const staffRoles = useMemo(() => [...new Set(businessData.assignees.map(person => person.role))]
    .sort((left, right) => left.localeCompare(right, 'id'))
    .map(role => ({ value: role, label: displayRole(role) })), [businessData.assignees])
  const visibleStaff = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('id')
    return businessData.assignees
      .filter(person => roleFilter === 'all' || person.role === roleFilter)
      .filter(person => !normalized || `${person.full_name} ${displayRole(person.role)}`.toLocaleLowerCase('id').includes(normalized))
      .sort((left, right) => {
        const comparison = String(left.full_name || '').localeCompare(String(right.full_name || ''), 'id')
        return sortOrder === 'desc' ? -comparison : comparison
      })
  }, [businessData.assignees, query, roleFilter, sortOrder])
  const activityItems = adminDashboard?.activity || []
  const attentionCount = adminDashboard
    ? (adminDashboard.newConsultationCount || 0)
      + (adminDashboard.activeTicketCount || 0)
      + (businessData.invoices.filter(invoice => invoice.status === 'pending_verification').length)
      + businessData.approvals.filter(approval => approval.status === 'pending').length
      + businessData.projects.filter(project => ['active', 'on_hold'].includes(project.status) && project.target_date && project.target_date < currentDate).length
    : 0

  return <section className="super-admin-panel">
    <header className="super-admin-heading"><div><span>{t('PUSAT KONTROL')}</span><h2>{t('Ringkasan akses dan tenant')}</h2><p>{t('Data yang tersedia di workspace ini, tanpa mengubah akun atau hak akses.')}</p></div><ShieldCheck size={23} /></header>
    {loading && <Skeleton rows={3} label={t('Memuat ringkasan super admin')} />}
    {!loading && error && <ErrorState message={t('Ringkasan Super Admin gagal dimuat. Periksa koneksi lalu coba lagi.')} onRetry={onRetry} />}
    {!loading && !error && <>
      <div className="super-admin-stats">
        <article><span><Users size={18} /></span><div><small>{t('Staf aktif')}</small><strong>{businessData.assignees.length}</strong><p>{t('Dapat ditugaskan ke pekerjaan.')}</p></div></article>
        <article><span><BriefcaseBusiness size={18} /></span><div><small>{t('Perusahaan aktif')}</small><strong>{businessData.companies.length}</strong><p>{t('Tenant yang tampil pada data workspace.')}</p></div></article>
        <article className="unavailable"><span><Clock3 size={18} /></span><div><small>{t('Akun menunggu aktivasi')}</small><strong>—</strong><p>{t('Status aktivasi tidak tersedia di data ini.')}</p></div></article>
        <article><span><Activity size={18} /></span><div><small>{t('Aktivitas terbaru')}</small><strong>{activityItems.length}</strong><p>{t('Entri yang terakhir dimuat.')}</p></div></article>
        <article><span><Inbox size={18} /></span><div><small>{t('Perlu perhatian')}</small><strong>{attentionCount}</strong><p>{t('Item operasional yang belum selesai.')}</p></div></article>
      </div>

      <div className="super-admin-management-grid">
        <section className="panel super-admin-users">
          <header><div><span>{t('AKUN STAF')}</span><h3>{t('Staf yang dapat ditugaskan')}</h3></div><strong>{visibleStaff.length}</strong></header>
          <p className="super-admin-helper">{t('Daftar ini hanya mencakup staf aktif yang saat ini tersedia di workspace. Email dan status akun pelanggan tidak disertakan.')}</p>
          <FilterBar
            query={query}
            onQueryChange={setQuery}
            searchPlaceholder={t('Cari nama staf...')}
            status={roleFilter}
            onStatusChange={setRoleFilter}
            statusPlaceholder={t('Semua peran')}
            statusAriaLabel={t('Filter berdasarkan peran')}
            statuses={staffRoles}
            sortOrder={sortOrder}
            onSortChange={setSortOrder}
            sortOptions={[{ value: 'asc', label: t('Nama A–Z') }, { value: 'desc', label: t('Nama Z–A') }]}
          />
          {visibleStaff.length
            ? <DataTable label={t('Daftar staf aktif')}><table><thead><tr><th>{t('Nama')}</th><th>{t('Peran')}</th><th>{t('Status')}</th><th>{t('Pengelolaan akun')}</th></tr></thead><tbody>{visibleStaff.map(person => <tr key={person.id}><td data-label={t('Nama')}><b>{person.full_name || t('Nama belum diatur')}</b></td><td data-label={t('Peran')}><span className={`super-admin-role-badge role-${person.role}`}>{displayRole(person.role)}</span></td><td data-label={t('Status')}><StatusBadge status="active" label={t('Aktif')} /></td><td data-label={t('Pengelolaan akun')}><div className="super-admin-disabled-actions"><button type="button" disabled title={t('Pengelolaan akun belum tersedia di workspace ini.')}>{t('Edit')}</button><button type="button" disabled title={t('Pengelolaan akun belum tersedia di workspace ini.')}>{t('Nonaktifkan')}</button><button type="button" disabled title={t('Reset password belum tersedia di workspace ini.')}>{t('Reset password')}</button></div></td></tr>)}</tbody></table></DataTable>
            : <EmptyState icon={Users} title={t(query || roleFilter !== 'all' ? 'Staf tidak ditemukan' : 'Belum ada staf yang tersedia')} description={t('Ubah pencarian atau peran untuk melihat daftar yang sesuai.')} />}
          <div className="super-admin-unavailable-note"><ShieldCheck size={17} /><span>{t('Tambah, edit, nonaktifkan, dan reset password belum tersedia tanpa layanan manajemen akun. Tidak ada perubahan akun yang disimpan dari halaman ini.')}</span></div>
        </section>
        <section className="panel super-admin-activity">
          <header><div><span>{t('JEJAK PERUBAHAN')}</span><h3>{t('Aktivitas terbaru')}</h3></div><Activity size={19} /></header>
          <ActivityFeed items={activityItems} loading={false} error="" emptyText={t('Belum ada aktivitas yang dapat ditampilkan.')} />
        </section>
      </div>

      <section className="panel super-admin-companies">
        <header><div><span>{t('TENANT')}</span><h3>{t('Perusahaan aktif')}</h3></div><strong>{businessData.companies.length}</strong></header>
        <p className="super-admin-helper">{t('Daftar mengikuti perusahaan aktif yang tersedia pada data workspace.')}</p>
        {businessData.companies.length
          ? <div className="super-admin-company-list">{businessData.companies.slice(0, 6).map(item => <article key={item.id}><span>{item.code || 'DSI'}</span><div><strong>{item.name}</strong><small>{t('Tenant aktif')}</small></div><StatusBadge status="active" label={t('Aktif')} /></article>)}</div>
          : <EmptyState icon={BriefcaseBusiness} title={t('Belum ada perusahaan aktif')} description={t('Perusahaan akan tampil setelah tersedia di workspace.')} />}
      </section>

      <section className="panel super-admin-permissions">
        <header><div><span>{t('AKSES WORKSPACE')}</span><h3>{t('Matriks hak akses')}</h3></div><ShieldCheck size={19} /></header>
        <p className="super-admin-helper">{t('Ringkasan tindakan yang tersedia menurut peran di antarmuka workspace. Kebijakan akses tetap ditentukan oleh sistem.')}</p>
        <div className="super-admin-matrix-wrap"><table className="super-admin-matrix"><thead><tr><th>{t('Tindakan')}</th><th>{t('Super Admin')}</th><th>{t('Admin')}</th><th>{t('Finance')}</th><th>{t('Project Manager')}</th><th>{t('Technical Support')}</th></tr></thead><tbody>{superAdminPermissionRows.map(row => <tr key={row.label}><th scope="row">{t(row.label)}</th>{['super_admin', 'admin', 'finance', 'project_manager', 'technical_support'].map(role => <td key={role}>{row.roles.includes(role) ? <CircleCheck size={17} aria-label={t('Diizinkan')} /> : <span aria-label={t('Tidak ditampilkan')}>—</span>}</td>)}</tr>)}</tbody></table></div>
      </section>
      <p className="super-admin-system-note"><strong>{t('Catatan pengaturan:')}</strong> {t('Perubahan peran, status akun, dan kebijakan akses membutuhkan layanan manajemen akun yang tidak tersedia pada workspace ini.')}</p>
    </>}
  </section>
}

function TablePagination({ page, pageCount, onChange, total }) {
  if (pageCount <= 1) return <div className="business-pagination"><span>{t('{total} data', { total })}</span></div>
  return <div className="business-pagination"><span>{t('Halaman {page} dari {pageCount} · {total} data', { page, pageCount, total })}</span><div><button className="table-action" disabled={page === 1} onClick={() => onChange(page - 1)}>{t('Sebelumnya')}</button><button className="table-action" disabled={page === pageCount} onClick={() => onChange(page + 1)}>{t('Berikutnya')}</button></div></div>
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
  if (!invoices.length) return <TableEmpty>{t('Belum ada invoice.')}</TableEmpty>
  const hasActions = customer || canReviewPayments
  return <DataTable label={t('Daftar invoice')}><table><thead><tr><th>{t('Nomor invoice')}</th>{!customer && <th>{t('Perusahaan')}</th>}<th>{t('Tanggal terbit')}</th><th>{t('Jatuh tempo')}</th><th>{t('Jumlah')}</th><th>{t('Status')}</th><th>{t('Detail')}</th>{hasActions && <th>{t('Tindakan')}</th>}</tr></thead><tbody>{invoices.map(item => {
    const payments = item.payments || []
    const pendingPayment = payments.find(payment => payment.status === 'submitted')
    return <Fragment key={item.id}><tr><td data-label={t('Nomor invoice')}><b>{item.number}</b></td>{!customer && <td data-label={t('Perusahaan')}>{item.company?.name || '—'}</td>}<td data-label={t('Tanggal terbit')}>{formatBusinessDate(item.issue_date)}</td><td data-label={t('Jatuh tempo')}>{formatBusinessDate(item.due_date)}</td><td data-label={t('Jumlah')}>{formatCurrency(item.total)}</td><td data-label={t('Status')}><StatusBadge status={item.status} label={statusLabel(item.status)} /></td><td data-label={t('Detail')}><button className="table-action" onClick={() => setExpandedInvoiceId(current => current === item.id ? '' : item.id)}>{expandedInvoiceId === item.id ? t('Tutup') : t('Rincian')}</button></td>{hasActions && <td data-label={t('Tindakan')}>{customer && ['unpaid', 'overdue'].includes(item.status) ? <button className="table-action" onClick={() => onUploadProof(item)}>{t('Kirim bukti')}</button> : canReviewPayments && pendingPayment ? <button className="table-action" disabled={reviewBusyId === pendingPayment.id} onClick={() => onReviewPayment(pendingPayment, 'verified')}>{reviewBusyId === pendingPayment.id ? t('Menyimpan...') : t('Verifikasi')}</button> : '—'}</td>}</tr>{expandedInvoiceId === item.id && <tr className="table-detail-row"><td colSpan={customer ? 7 : hasActions ? 8 : 7}><div className="invoice-detail">{(item.items || []).length ? item.items.map(line => <article className="invoice-detail-line" key={line.id}><div className="invoice-detail-description"><strong>{line.description}</strong><span>{line.qty} × {formatCurrency(line.unit_price)}</span></div><div className="invoice-detail-subtotal"><span>=</span><strong>{formatCurrency(line.subtotal)}</strong></div></article>) : <span>{t('Tidak ada rincian item.')}</span>}</div><div className="payment-history"><strong>{t('Riwayat transaksi')}</strong>{payments.length ? payments.map(payment => <article key={payment.id}><div><span>{statusLabel(payment.status)} · {t(payment.method.replaceAll('_', ' '))} · {formatBusinessDate(payment.created_at)}</span><small>{payment.notes || (payment.verified_at ? `${t('Diproses')} ${formatBusinessDate(payment.verified_at)}` : '')}</small></div><div className="row-actions"><button className="table-action" onClick={() => onDownloadProof(payment.proof_file_path)}>{t('Bukti')}</button>{canReviewPayments && payment.status === 'submitted' && <><button className="table-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'verified')}>{t('Verifikasi')}</button><button className="table-action danger-action" disabled={reviewBusyId === payment.id} onClick={() => onReviewPayment(payment, 'rejected')}>{t('Tolak')}</button></>}</div></article>) : <span>{t('Belum ada transaksi pembayaran.')}</span>}</div></td></tr>}</Fragment>
  })}</tbody></table></DataTable>
}

function ProjectTable({ projects, canManage = false, onManage }) {
  if (!projects.length) return <TableEmpty>{t('Belum ada proyek')}</TableEmpty>
  const showManage = typeof canManage === 'function' ? canManage : () => canManage
  const hasManageColumn = projects.some(showManage)
  return <DataTable label={t('Daftar proyek')}><table><thead><tr><th>{t('Perusahaan')}</th><th>{t('Nama proyek')}</th><th>{t('Progress')}</th><th>{t('Tahap')}</th><th>{t('Target selesai')}</th><th>{t('Status')}</th>{hasManageColumn && <th>{t('Aksi')}</th>}</tr></thead><tbody>{projects.map(project => <tr key={project.id}><td data-label={t('Perusahaan')}><b>{project.company?.name || '—'}</b></td><td data-label={t('Nama proyek')}>{project.name}</td><td data-label={t('Progress')}><div className="table-progress"><i style={{ width: `${project.progress_percent}%` }} /><span>{project.progress_percent}%</span></div></td><td data-label={t('Tahap')}>{project.current_phase ? t(project.current_phase) : '—'}</td><td data-label={t('Target selesai')}>{formatBusinessDate(project.target_date)}</td><td data-label={t('Status')}><StatusBadge status={project.status} label={statusLabel(project.status)} /></td>{hasManageColumn && <td data-label={t('Aksi')}>{showManage(project) ? <button className="table-action" onClick={() => onManage(project)}>{t('Kelola')}</button> : '—'}</td>}</tr>)}</tbody></table></DataTable>
}

function ServiceTable({ services }) {
  if (!services.length) return <TableEmpty>{t('Belum ada layanan')}</TableEmpty>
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
      <span className="service-card-expiry">{t('Aktif sampai')} <strong className="service-card-date">{formatBusinessDate(service.active_until)}</strong></span>
      {expiringSoon && <span className="service-card-renewal"><Clock3 size={14} />{t('Masa aktif berakhir dalam {days} hari', { days: daysRemaining })}</span>}
    </article>
  })}</div>
}

function readableProjectPhase(name = '') {
  const phase = name.toLocaleLowerCase('id')
  if (phase.includes('discovery') || phase.includes('analisis')) return t('Analisis kebutuhan')
  if (phase.includes('design') || phase.includes('rancang')) return t('Rancangan solusi')
  if (phase.includes('development') || phase.includes('pengembangan')) return t('Pengerjaan sistem')
  if (phase.includes('uat') || phase.includes('testing') || phase.includes('uji')) return t('Uji coba bersama')
  if (phase.includes('go live') || phase.includes('live') || phase.includes('mulai digunakan')) return t('Mulai digunakan')
  return name || t('Tahap implementasi')
}

function projectPhaseDescription(name = '') {
  const phase = name.toLocaleLowerCase('id')
  if (phase.includes('discovery') || phase.includes('analisis')) return t('Tim memetakan alur kerja dan kebutuhan perusahaan.')
  if (phase.includes('design') || phase.includes('rancang')) return t('Rancangan alur dan data disiapkan bersama.')
  if (phase.includes('development') || phase.includes('pengembangan')) return t('Solusi disiapkan sesuai kebutuhan yang disepakati.')
  if (phase.includes('uat') || phase.includes('testing') || phase.includes('uji')) return t('Anda dapat mencoba hasil sebelum mulai digunakan.')
  if (phase.includes('go live') || phase.includes('live') || phase.includes('mulai digunakan')) return t('Solusi mulai digunakan dalam kegiatan harian.')
  return t('Tim menyelesaikan tahap ini dan menyiapkan langkah berikutnya.')
}

function projectPhaseStatusLabel(status) {
  const label = ({
    pending: 'Belum dimulai',
    in_progress: 'Sedang berjalan',
    completed: 'Selesai',
    blocked: 'Terhambat',
  })[status] || statusLabel(status)
  return t(label)
}

function CustomerProjectCards({ projects }) {
  const [expandedProjectId, setExpandedProjectId] = useState('')
  if (!projects.length) return <EmptyState icon={BriefcaseBusiness} title={t('Belum ada proyek')} description={t('Proyek implementasi akan tampil di sini setelah dimulai.')} />
  return <div className="customer-project-grid">{projects.map(project => {
    const progress = Math.max(0, Math.min(100, Number(project.progress_percent) || 0))
    const phases = [...(project.phases || [])].sort((left, right) => left.sort_order - right.sort_order)
    const detailsOpen = expandedProjectId === project.id
    const detailsId = `customer-project-details-${project.id}`
    return <article className="customer-project-card" key={project.id}>
      <header><span className="customer-project-icon"><BriefcaseBusiness size={19} /></span><StatusBadge status={project.status} label={statusLabel(project.status)} /></header>
      <h2>{project.name}</h2>
      <p>{project.company?.name || t('Proyek perusahaan Anda')}</p>
      <div className="customer-project-progress-label"><span>{t('Progres saat ini')}</span><strong>{progress}%</strong></div>
      <div className="customer-project-progress"><i style={{ width: `${progress}%` }} /></div>
      <dl><div><dt>{t('Tahap')}</dt><dd>{readableProjectPhase(project.current_phase)}</dd></div><div><dt>{t('Target selesai')}</dt><dd>{formatBusinessDate(project.target_date)}</dd></div></dl>
      <button type="button" className="customer-project-details-toggle" aria-expanded={detailsOpen} aria-controls={detailsOpen ? detailsId : undefined} onClick={() => setExpandedProjectId(detailsOpen ? '' : project.id)}>
        {detailsOpen ? t('Tutup detail') : t('Detail proyek')}<ChevronDown size={16} />
      </button>
      {detailsOpen && <section id={detailsId} className="customer-project-details" aria-label={`${t('Detail proyek')} ${project.name}`}>
        {project.description && <p>{project.description}</p>}
        <h3>{t('Tahapan implementasi')}</h3>
        {phases.length
          ? <ol className="customer-project-phase-list">{phases.map((phase, index) => <li className={`customer-project-phase ${phase.status}`} key={phase.id}>
            <span className="customer-project-phase-marker">{phase.status === 'completed' ? <CircleCheck size={16} /> : index + 1}</span>
            <div><strong>{readableProjectPhase(phase.name)}</strong><span>{projectPhaseStatusLabel(phase.status)}</span><small>{projectPhaseDescription(phase.name)}</small></div>
            <time>{phase.due_date ? formatBusinessDate(phase.due_date) : t('Belum dijadwalkan')}</time>
          </li>)}</ol>
          : <p className="customer-project-no-phases">{t('Tahapan proyek belum tersedia.')}</p>}
      </section>}
    </article>
  })}</div>
}

function CustomerContractCards({ contracts }) {
  if (!contracts.length) return <EmptyState icon={FileText} title={t('Belum ada kontrak')} description={t('Dokumen kerja sama akan muncul di sini saat tersedia.')} />
  return <div className="customer-contract-list">{contracts.map(contract => <article className="customer-contract-card" key={contract.id}>
    <span className="customer-contract-icon"><FileText size={21} /></span>
    <div className="customer-contract-copy"><span>{contract.number}</span><h2>{contract.title}</h2><p>{t('Berlaku')} {formatBusinessDate(contract.start_date)} – {formatBusinessDate(contract.end_date)}</p></div>
    <StatusBadge status={contract.status} label={statusLabel(contract.status)} />
    {contract.file_path && <span className="customer-contract-file">{t('Dokumen tersedia')}</span>}
  </article>)}</div>
}

function QuotationTable({ quotations }) {
  if (!quotations.length) return <TableEmpty>{t('Belum ada quotation')}</TableEmpty>
  return <DataTable label={t('Daftar quotation')}><table><thead><tr><th>{t('Nomor')}</th><th>{t('Perusahaan')}</th><th>{t('Judul')}</th><th>{t('Nilai')}</th><th>{t('Berlaku sampai')}</th><th>{t('Status')}</th></tr></thead><tbody>{quotations.map(quotation => <tr key={quotation.id}><td data-label={t('Nomor')}><b>{quotation.number}</b></td><td data-label={t('Perusahaan')}>{quotation.company?.name || '—'}</td><td data-label={t('Judul')}>{quotation.title}</td><td data-label={t('Nilai')}>{formatCurrency(quotation.total)}</td><td data-label={t('Berlaku sampai')}>{formatBusinessDate(quotation.valid_until)}</td><td data-label={t('Status')}><StatusBadge status={quotation.status} label={statusLabel(quotation.status)} /></td></tr>)}</tbody></table></DataTable>
}

function ApprovalTable({ approvals, projects }) {
  if (!approvals.length) return <TableEmpty>{t('Belum ada approval proyek')}</TableEmpty>
  const projectNames = new Map(projects.map(project => [project.id, project.name]))
  return <DataTable label={t('Riwayat persetujuan')}><table><thead><tr><th>{t('Approval')}</th><th>{t('Proyek')}</th><th>{t('Diminta')}</th><th>{t('Status')}</th><th>{t('Diputuskan')}</th></tr></thead><tbody>{approvals.map(approval => <tr key={approval.id}><td data-label={t('Approval')}><b>{approval.title}</b><small className="cell-subtitle">{approval.description}</small></td><td data-label={t('Proyek')}>{projectNames.get(approval.project_id) || '—'}</td><td data-label={t('Diminta')}>{formatBusinessDate(approval.requested_at)}</td><td data-label={t('Status')}><StatusBadge status={approval.status} label={statusLabel(approval.status)} /></td><td data-label={t('Diputuskan')}>{approval.decided_at ? formatBusinessDate(approval.decided_at) : '—'}</td></tr>)}</tbody></table></DataTable>
}

function CompanyTable({ companies, businessData }) {
  const [expandedCompanyId, setExpandedCompanyId] = useState('')
  if (!companies.length) return <TableEmpty>{t('Belum ada perusahaan')}</TableEmpty>
  return <DataTable label={t('Daftar perusahaan')}><table><thead><tr><th>{t('Nama perusahaan')}</th><th>{t('Kode')}</th><th>{t('Status')}</th><th>{t('Layanan')}</th><th>{t('Proyek')}</th><th>{t('Invoice')}</th><th>{t('Detail')}</th></tr></thead><tbody>{companies.map(item => {
    const companyServices = businessData.services.filter(service => service.company_id === item.id)
    const companyProjects = businessData.projects.filter(project => project.company_id === item.id)
    const companyInvoices = businessData.invoices.filter(invoice => invoice.company_id === item.id)
    return <Fragment key={item.id}><tr><td data-label={t('Nama perusahaan')}><b>{item.name}</b></td><td data-label={t('Kode')}>{item.code}</td><td data-label={t('Status')}><StatusBadge status={item.is_active ? 'active' : 'inactive'} label={item.is_active ? t('Aktif') : t('Tidak aktif')} /></td><td data-label={t('Layanan')}>{companyServices.length}</td><td data-label={t('Proyek')}>{companyProjects.length}</td><td data-label={t('Invoice')}>{companyInvoices.length}</td><td data-label={t('Detail')}><button className="table-action" onClick={() => setExpandedCompanyId(current => current === item.id ? '' : item.id)}>{expandedCompanyId === item.id ? t('Tutup') : t('Lihat')}</button></td></tr>{expandedCompanyId === item.id && <tr className="table-detail-row"><td colSpan="7"><div className="company-detail"><section><strong>{t('Layanan')}</strong>{companyServices.length ? companyServices.map(service => <span key={service.id}>{service.package_name} · {statusLabel(service.status)}</span>) : <span>{t('Tidak ada layanan.')}</span>}</section><section><strong>{t('Proyek')}</strong>{companyProjects.length ? companyProjects.map(project => <span key={project.id}>{project.name} · {project.progress_percent}%</span>) : <span>{t('Tidak ada proyek.')}</span>}</section><section><strong>{t('Invoice')}</strong>{companyInvoices.length ? companyInvoices.map(invoice => <span key={invoice.id}>{invoice.number} · {formatCurrency(invoice.total)} · {statusLabel(invoice.status)}</span>) : <span>{t('Tidak ada invoice.')}</span>}</section></div></td></tr>}</Fragment>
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
  const companyName = company?.name || t('Perusahaan belum terhubung')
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
    Beranda: t('Lihat hal penting yang perlu ditindaklanjuti dan perkembangan akun Anda.'),
    Layanan: t('Periksa paket layanan perusahaan dan masa aktifnya.'),
    Kontrak: t('Lihat status dan masa berlaku dokumen kerja sama.'),
    Billing: t('Pantau tagihan, kirim bukti pembayaran, dan lihat riwayat invoice.'),
    Proyek: t('Pantau progres implementasi dan tahap pekerjaan.'),
    Konsultasi: t('Ajukan pertanyaan dan ikuti balasan tim kami di sini.'),
    Support: t('Laporkan kendala dan pantau pembaruan tiket Anda.'),
    'Knowledge Base': t('Cari panduan singkat untuk menggunakan portal.'),
  }
  const newConsultation = () => onNavigate(`${portalPagePath(profile.role, 'Konsultasi')}?new=consultation`)
  const pageAction = ['Layanan', 'Kontrak', 'Proyek'].includes(active)
    ? <button className="primary-button" onClick={newConsultation}><MessageCircle size={16} />{t('Ajukan konsultasi')}</button>
    : null

  return (
    <div className="portal-layout customer">
      {sidebarOpen && <button className="portal-drawer-overlay" type="button" aria-label={t('Tutup menu')} onClick={() => setSidebarOpen(false)} />}
      <aside id="portal-navigation" className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`}><Logo /><button className="portal-drawer-close" type="button" aria-label={t('Tutup menu')} onClick={() => setSidebarOpen(false)}><X size={20} /></button><nav className="customer-nav">{navGroups.map(group => <div className="customer-nav-group" key={group.label}><span>{t(group.label)}</span>{group.items.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} aria-current={active === label ? 'page' : undefined} onClick={() => { navigateToSection(label); setSidebarOpen(false) }}><Icon size={18} /><span>{t(label)}</span>{label === 'Billing' && overdueInvoices.length > 0 && <b className="sidebar-count" aria-label={t('{count} overdue invoices', { count: overdueInvoices.length })}>{overdueInvoices.length}</b>}</button>)}</div>)}</nav><div className="sidebar-account"><div className="avatar">{initials}</div><div><strong>{companyName}</strong><span>{displayName} · {t(roleLabel)}</span></div><ChevronDown size={15} aria-label={t('Perusahaan aktif')} /><button className="mobile-drawer-logout" onClick={leave} aria-label={t('Keluar')}><LogOut size={18} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" type="button" aria-label={t(sidebarOpen ? 'Tutup menu' : 'Buka menu')} aria-expanded={sidebarOpen} aria-controls="portal-navigation" onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="topbar-context"><strong>{companyName}</strong><span>{t(active)}</span></div><div className="topbar-actions"><LanguageSwitcher /><ThemeToggle /><button aria-label={t(globalSearchOpen ? 'Tutup pencarian' : 'Cari data perusahaan')} aria-expanded={globalSearchOpen} onClick={() => { setGlobalSearchOpen(value => !value); setGlobalSearchQuery('') }}>{globalSearchOpen ? <X size={18} /> : <Search size={18} />}</button><NotificationBell profileId={profile.id} onNavigate={onNavigate} /><div className="top-avatar">{initials}</div><button onClick={leave} aria-label={t('Keluar')}><LogOut size={18} /></button></div>
          {globalSearchOpen && <div className="customer-global-search"><Search size={17} aria-hidden="true" /><input autoFocus value={globalSearchQuery} onChange={event => setGlobalSearchQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setGlobalSearchOpen(false) }} placeholder={t('Cari invoice, proyek, layanan, kontrak...')} aria-label={t('Cari data perusahaan')} />{globalSearchQuery && <div className="customer-global-search-results">{globalSearchResults.length ? globalSearchResults.map((item, index) => <button key={`${item.section}-${item.title}-${index}`} onClick={() => { setActive(item.section); setListQuery(globalSearchQuery); setListStatus('all'); setListSortOrder('asc'); setGlobalSearchOpen(false) }}><span><strong>{item.title}</strong><small>{t(item.section)} · {item.detail}</small></span><ChevronRight size={16} /></button>) : <p>{t('Tidak ada hasil yang cocok.')}</p>}</div>}</div>}
        </header>
        <div className="portal-content">
          <PageHeader className={active === 'Beranda' ? 'customer-home-header' : ''} eyebrow={active === 'Beranda' ? undefined : `${t('PORTAL PELANGGAN')} · ${companyName}`} title={active === 'Beranda' ? `${t('Selamat datang,')} ${displayName}` : t(active)} description={active === 'Beranda' ? undefined : pageDescriptions[active]} breadcrumb={active === 'Beranda' ? undefined : [t('Beranda'), t(active)]} actions={pageAction} />
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Beranda' && <>
            <section className="customer-home-attention" aria-labelledby="customer-home-attention-heading">
              <h2 id="customer-home-attention-heading">{t('Perlu perhatian')}</h2>
              <div className="customer-home-attention-list">
                {overdueInvoices.slice(0, 3).map(invoice => <article className="customer-home-attention-row invoice" key={invoice.id}>
                  <strong className="customer-home-attention-title">{t('Tagihan jatuh tempo')}</strong>
                  <span className="customer-home-invoice-number">{invoice.number}</span>
                  <strong className="customer-home-attention-amount">{formatCurrency(invoice.total)}</strong>
                  <time className="customer-home-overdue-date">{t('Jatuh tempo')} {formatBusinessDate(invoice.due_date)}</time>
                  <button className="primary-button" onClick={() => onUploadProof(invoice)}><Upload size={15} />{t('Kirim bukti bayar')}</button>
                </article>)}
                {pendingApproval && <article className="customer-home-attention-row">
                  <div className="customer-home-attention-title"><strong>{t('Persetujuan proyek menunggu')}</strong><span>{pendingApproval.title}</span></div>
                  <div className="customer-action-buttons"><button className="primary-button" disabled={Boolean(approvalBusyId)} onClick={() => void onApprovalDecision(pendingApproval.id, 'approved')}>{approvalBusyId === pendingApproval.id ? t('Menyimpan...') : t('Setujui')}</button><button className="customer-action-reject" disabled={Boolean(approvalBusyId)} onClick={() => setApprovalToReject(pendingApproval)}>{t('Tolak')}</button></div>
                </article>}
                {latestTicketReply && <article className="customer-home-attention-row">
                  <div className="customer-home-attention-title"><strong>{t('Balasan tiket support terbaru')}</strong><span>{latestTicketReply.detail}</span></div>
                  <button className="customer-action-secondary" onClick={() => navigateToSection('Support')}>{t('Lihat tiket')} <ArrowRight size={15} /></button>
                </article>}
              </div>
              {!overdueInvoices.length && !pendingApproval && !latestTicketReply && activityLoading && <Skeleton rows={2} label={t('Memeriksa pembaruan akun')} />}
              {!overdueInvoices.length && !pendingApproval && !latestTicketReply && !activityLoading && <p className="customer-home-attention-empty">{t('Tidak ada tagihan jatuh tempo, persetujuan, atau balasan tiket yang perlu ditindaklanjuti saat ini.')}</p>}
            </section>
            <section className="customer-home-kpis" aria-label={t('Statistik akun')}>
              <button className="customer-home-stat-card" type="button" onClick={() => navigateToSection('Layanan')}>
                <span>{t('Layanan aktif')}</span><strong>{companyServices.length}</strong><small>{t('Paket layanan')}</small>
              </button>
              <button className="customer-home-stat-card" type="button" onClick={() => navigateToSection('Billing')}>
                <span>{t('Tagihan belum lunas')}</span><strong>{outstandingInvoices.length}</strong><small>{formatCurrency(outstandingTotal)}</small>
              </button>
              <button className="customer-home-stat-card" type="button" onClick={() => navigateToSection('Proyek')}>
                <span>{t('Proyek berjalan')}</span><strong>{activeProject ? 1 : 0}</strong><small>{progressPercent}% {t('progres')}</small>
                <i className="customer-home-stat-progress"><i style={{ width: `${progressPercent}%` }} /></i>
              </button>
            </section>
            <section className="customer-project-feature customer-home-project">
              <header><div><span>{t('PERJALANAN IMPLEMENTASI')}</span><h2>{activeProject?.name || t('Proyek Anda')}</h2><p>{activeProject ? `${progressPercent}% ${t('selesai')} · ${readableProjectPhase(activeProject.current_phase)}` : t('Tahapan proyek akan tampil setelah proyek dimulai.')}</p></div><button className="customer-link-button" onClick={() => navigateToSection('Proyek')}>{t('Semua proyek')} <ArrowRight size={16} /></button></header>
              {activeProject && activeProject.phases.length > 0
                ?                 <div className="customer-project-stepper" aria-label={t('Progres proyek {percent}%', { percent: progressPercent })}>
                  {activeProject.phases.map((phase, index) => <article className={`customer-phase-step ${phase.status === 'completed' ? 'completed' : phase.status === 'in_progress' ? 'current' : ''}`} key={phase.id}>
                    <span className="customer-phase-marker">{phase.status === 'completed' ? <CircleCheck size={20} /> : <b>{String(index + 1).padStart(2, '0')}</b>}</span><span className="customer-phase-line" />
                    <div><small>{t(phase.status === 'completed' ? 'SELESAI' : phase.status === 'in_progress' ? 'SEDANG BERJALAN' : 'BERIKUTNYA')}</small><h3>{readableProjectPhase(phase.name)}</h3><p>{projectPhaseDescription(phase.name)}</p></div>
                  </article>)}
                </div>
                : <EmptyState icon={BriefcaseBusiness} title={activeProject ? t('Tahapan belum tersedia') : t('Belum ada proyek aktif')} description={activeProject ? t('Tim proyek akan menambahkan tahapan implementasi.') : t('Progres implementasi akan tampil saat proyek dibuat.')} />}
            </section>
            <details className="customer-activity-disclosure">
              <summary><span><Activity size={18} />{t('Aktivitas terbaru')}</span><ChevronDown size={17} /></summary>
              <ActivityFeed items={dashboardActivity} loading={activityLoading} error={activityError} emptyText={t('Aktivitas pesan, pembayaran, dan tiket akan muncul di sini.')} />
            </details>
          </>}
          {active === 'Billing' && <section className="customer-billing-page">
            <section className="billing-hero">
              <div><span>{t('TAGIHAN PERUSAHAAN')}</span><h2>{formatCurrency(payableInvoices.reduce((total, invoice) => total + Number(invoice.total), 0))}</h2><p>{payableInvoices.length ? `${payableInvoices.length} ${t('invoice perlu dibayar')}` : t('Tidak ada pembayaran yang perlu dilakukan saat ini.')}</p></div>
              <span className="billing-hero-icon"><WalletCards size={27} /></span>
              {payableInvoices.length > 0 && <button className="primary-button" onClick={() => onUploadProof(payableInvoices[0])}><Upload size={16} />{t('Kirim bukti pembayaran')}</button>}
            </section>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nomor invoice..." status={listStatus} onStatusChange={setListStatus} statuses={invoiceStatusOptions} sortOptions={[{ value: 'asc', label: 'Jatuh tempo terdekat' }, { value: 'desc', label: 'Jatuh tempo terjauh' }]} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <section className="billing-section">
              <header><div><span>{t('LANGKAH BERIKUTNYA')}</span><h2>{t('Perlu dibayar')}</h2></div><strong>{visibleInvoices.filter(isOutstandingInvoice).length}</strong></header>
              <InvoiceTable invoices={visibleInvoices.filter(isOutstandingInvoice)} customer onUploadProof={onUploadProof} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} />
            </section>
            <section className="billing-section history">
              <header><div><span>{t('ARSIP')}</span><h2>{t('Riwayat pembayaran')}</h2></div><strong>{visibleInvoices.filter(invoice => !isOutstandingInvoice(invoice)).length}</strong></header>
              <InvoiceTable invoices={visibleInvoices.filter(invoice => !isOutstandingInvoice(invoice))} customer onUploadProof={onUploadProof} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} />
            </section>
          </section>}
          {active === 'Support' && <section className="customer-conversation-page support-page"><div className="conversation-welcome support-welcome"><span><TicketCheck size={23} /></span><div><small>{t('PUSAT BANTUAN')}</small><h2>{t('Ceritakan kendala Anda')}</h2><p>{t('Tim support akan membalas melalui percakapan tiket ini.')}</p></div><button className="primary-button" onClick={() => onNavigate(`${portalPagePath(profile.role, 'Support')}?new=ticket`)}><Plus size={15} />{t('Buat tiket')}</button></div><SupportCenter profile={profile} role={profile.role} companyId={company?.id} selectedTicketId={supportTicketId} startCreating={new URLSearchParams(search).get('new') === 'ticket'} onNavigate={onNavigate} /></section>}
          {active === 'Proyek' && <section className="customer-projects-page">
            <div className="customer-page-summary project-summary"><span><TrendingUp size={21} /></span><div><strong>{visibleProjects.length} {t('proyek')}</strong><small>{t('Progres dan tahapan implementasi perusahaan Anda.')}</small></div><b>{visibleProjects.filter(project => !['completed', 'cancelled'].includes(project.status)).length} {t('berjalan')}</b></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nama proyek..." status={listStatus} onStatusChange={setListStatus} statuses={projectStatusOptions} sortOptions={[{ value: 'asc', label: 'Target terdekat' }, { value: 'desc', label: 'Target terjauh' }]} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <CustomerProjectCards projects={visibleProjects} />
          </section>}
          {active === 'Layanan' && <section className="customer-services-page">
            <div className="service-overview"><div className="service-overview-mark"><Package size={23} /></div><div><span>{t('PAKET PERUSAHAAN')}</span><h2>{companyServices.length} {t('layanan aktif')}</h2><p>{t('Lihat masa aktif dan status semua layanan Anda.')}</p></div><button className="secondary-button" onClick={newConsultation}><MessageCircle size={16} />{t('Tanya tentang layanan')}</button></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nama layanan..." status={listStatus} onStatusChange={setListStatus} statuses={serviceStatusOptions} sortOptions={[{ value: 'asc', label: 'Masa aktif terdekat' }, { value: 'desc', label: 'Masa aktif terjauh' }]} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <ServiceTable services={visibleServices} />
          </section>}
          {active === 'Kontrak' && <section className="customer-contracts-page">
            <div className="contract-summary"><span className="contract-summary-icon"><FileText size={23} /></span><div><span>{t('DOKUMEN KERJA SAMA')}</span><h2>{visibleContracts.length} {t('kontrak')}</h2><p>{t('Simpan informasi masa berlaku dan status kontrak perusahaan di satu tempat.')}</p></div><span className="contract-summary-count">{visibleContracts.filter(contract => contract.status === 'active').length}<small>{t('aktif')}</small></span></div>
            <FilterBar query={listQuery} onQueryChange={setListQuery} searchPlaceholder="Cari nomor atau judul kontrak..." status={listStatus} onStatusChange={setListStatus} statuses={contractStatusOptions} sortOptions={[{ value: 'asc', label: 'Berakhir paling awal' }, { value: 'desc', label: 'Berakhir paling akhir' }]} sortOrder={listSortOrder} onSortChange={setListSortOrder} />
            <CustomerContractCards contracts={visibleContracts} />
          </section>}
          {active === 'Konsultasi' && <section className="customer-conversation-page consultation-page"><div className="conversation-welcome consultation-welcome"><span><MessageCircle size={23} /></span><div><small>{t('KONSULTASI LANGSUNG')}</small><h2>{t('Diskusikan kebutuhan Anda')}</h2><p>{t('Ajukan pertanyaan, pilih jadwal, dan lanjutkan percakapan di portal.')}</p></div></div><ConsultationCenter profile={profile} role="customer" search={search} conversationId={conversationId} onNavigate={onNavigate} /></section>}
          {active === 'Knowledge Base' && <CustomerKnowledgeBase onNavigate={section => section === 'Konsultasi' ? newConsultation() : navigateToSection(section)} />}
        </div>
      </main>
      {approvalToReject && <ConfirmDialog title={t('Tolak persetujuan ini?')} description={t('Penolakan untuk “{title}” akan tercatat dan proyek tidak dapat melanjutkan langkah ini sampai ada tindak lanjut.', { title: approvalToReject.title })} confirmLabel={t('Tolak persetujuan')} busy={Boolean(approvalBusyId)} onCancel={() => setApprovalToReject(null)} onConfirm={async () => { await onApprovalDecision(approvalToReject.id, 'rejected'); setApprovalToReject(null) }} />}
    </div>
  )
}

function EmployeePortal({ businessData, businessLoading, businessError, adminDashboard, adminDashboardLoading, adminDashboardError, onRefreshAdminDashboard, paymentBusy, onRetry, company, roleLabel, displayName, initials, profile, unreadConsultationCount, onUnreadConsultationChange, onCreateProject, onCreateInvoice, onManageProject, onPaymentReview, onProofDownload, leave, onNavigate, path, search }) {
  const [dashboardDay] = useState(() => new Date())
  const [active, navigateToSection, conversationId] = usePortalSection(path, search, profile.role, 'Dashboard', onNavigate)
  const [sidebarOpen, setSidebarOpen] = usePortalDrawer()
  const [query, setQuery] = useState('')
  const [globalSearchQuery, setGlobalSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const globalSearchRef = useRef(null)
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
  const navGroups = [
    { label: 'OPERASIONAL', items: [[LayoutDashboard, 'Dashboard'], [Users, 'CRM'], [CalendarDays, 'Konsultasi'], [FileText, 'Proposal'], [BriefcaseBusiness, 'Proyek'], [TicketCheck, 'Support']] },
    { label: 'KEUANGAN', items: [[WalletCards, 'Finance']] },
    { label: 'SISTEM', items: [[BarChart3, 'Laporan'], [Settings, 'Admin']] },
  ]
  const activeProjects = businessData.projects.filter(project => ['active', 'on_hold'].includes(project.status))
  const delayedProjects = activeProjects.filter(project => project.target_date && project.target_date < currentDate)
  const outstandingInvoices = businessData.invoices.filter(isOutstandingInvoice)
  const outstandingTotal = outstandingInvoices.reduce((sum, invoice) => sum + Number(invoice.total), 0)
  const pendingApprovals = businessData.approvals.filter(approval => approval.status === 'pending')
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
  const onSearch = value => {
    setQuery(value)
    setPage(1)
  }
  const selectGlobalSearchResult = (section, item) => {
    setActive(section)
    setQuery(item.title)
    setGlobalSearchQuery('')
    setSearchOpen(false)
  }
  const navBadgeCount = label => {
    if (label === 'Konsultasi') return Math.max(unreadConsultationCount, adminDashboard?.newConsultationCount || 0)
    if (label === 'Finance') return unverifiedInvoices.length
    if (label === 'Support') return activeTicketCount
    return 0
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
  const activeTicketCount = adminDashboard?.activeTicketCount || 0
  const pendingInvoiceCount = ['unpaid', 'overdue', 'pending_verification']
    .reduce((sum, status) => sum + statusTotal(adminDashboard?.invoiceStatus, status), 0)
  const todayActions = [
    { key: 'consultation', title: 'Konsultasi baru belum dibaca', detail: 'Tinjau permintaan pelanggan yang baru masuk.', count: Math.max(unreadConsultationCount, adminDashboard?.newConsultationCount || 0), section: 'Konsultasi', icon: MessageCircle, tone: 'blue', action: 'Buka inbox' },
    { key: 'payment', title: 'Pembayaran perlu diverifikasi', detail: 'Periksa bukti transfer yang menunggu keputusan.', count: unverifiedInvoices.length, section: 'Finance', icon: WalletCards, tone: 'amber', action: 'Tinjau pembayaran' },
    { key: 'approval', title: 'Approval proyek menunggu', detail: 'Buka proyek untuk melihat keputusan pelanggan.', count: pendingApprovals.length, section: 'Proyek', icon: FileText, tone: 'violet', action: 'Buka approval' },
    { key: 'project', title: 'Proyek melewati target', detail: 'Periksa target dan progres proyek aktif.', count: delayedProjects.length, section: 'Proyek', icon: BriefcaseBusiness, tone: 'red', action: 'Lihat proyek' },
    { key: 'support', title: 'Tiket support terbuka', detail: 'Tinjau tiket yang belum selesai.', count: activeTicketCount, section: 'Support', icon: TicketCheck, tone: 'green', action: 'Buka tiket' },
  ]
  const visibleTodayActions = todayActions.filter(item => item.count > 0)
  const globalSearchGroups = useMemo(() => {
    const normalized = globalSearchQuery.trim().toLocaleLowerCase('id')
    if (!normalized) return []
    return [
      {
        type: 'Perusahaan',
        section: 'CRM',
        items: businessData.companies
          .filter(item => `${item.name} ${item.code}`.toLocaleLowerCase('id').includes(normalized))
          .slice(0, 4)
          .map(item => ({ title: item.name, detail: item.code || 'Perusahaan' })),
      },
      {
        type: 'Proyek',
        section: 'Proyek',
        items: businessData.projects
          .filter(item => `${item.name} ${item.company?.name || ''}`.toLocaleLowerCase('id').includes(normalized))
          .slice(0, 4)
          .map(item => ({ title: item.name, detail: item.company?.name || statusLabel(item.status) })),
      },
      {
        type: 'Invoice',
        section: 'Finance',
        items: businessData.invoices
          .filter(item => `${item.number} ${item.company?.name || ''}`.toLocaleLowerCase('id').includes(normalized))
          .slice(0, 4)
          .map(item => ({ title: item.number, detail: `${item.company?.name || 'Perusahaan'} · ${formatCurrency(item.total)}` })),
      },
    ].filter(group => group.items.length)
  }, [businessData.companies, businessData.invoices, businessData.projects, globalSearchQuery])

  useEffect(() => {
    const handleShortcut = event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLocaleLowerCase() !== 'k') return
      event.preventDefault()
      setSearchOpen(true)
      window.setTimeout(() => globalSearchRef.current?.focus(), 0)
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [])
  const supportStatuses = groupDashboardCounts(adminDashboard?.supportStatusPriority, 'status')
  const supportPriorities = groupDashboardCounts(adminDashboard?.supportStatusPriority, 'priority')

  return (
    <div className="portal-layout employee">
      {sidebarOpen && <button className="portal-drawer-overlay" type="button" aria-label={t('Tutup menu')} onClick={() => setSidebarOpen(false)} />}
      <aside id="portal-navigation" className={`portal-sidebar employee-sidebar ${sidebarOpen ? 'open' : ''}`}><Logo inverse /><button className="portal-drawer-close" type="button" aria-label={t('Tutup menu')} onClick={() => setSidebarOpen(false)}><X size={20} /></button><nav>{navGroups.map(group => <div className="employee-nav-group" key={group.label}><span>{t(group.label)}</span>{group.items.map(([Icon, label]) => { const count = navBadgeCount(label); return <button key={label} className={active === label ? 'active' : ''} aria-current={active === label ? 'page' : undefined} onClick={() => { setActive(label); setSidebarOpen(false) }}><Icon size={18} /><span>{t(label)}</span>{count > 0 && <b className="employee-nav-count" aria-label={t('{count} items need follow-up', { count })}>{count > 99 ? '99+' : count}</b>}</button> })}</div>)}</nav><div className="sidebar-account dark"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>{t(roleLabel)} · {company?.name || 'DSI'}</span></div><button onClick={leave} aria-label={t('Keluar')}><LogOut size={16} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar employee-topbar"><button className="mobile-menu" type="button" aria-label={t(sidebarOpen ? 'Tutup menu' : 'Buka menu')} aria-expanded={sidebarOpen} aria-controls="portal-navigation" onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button><button className="mobile-search-trigger" type="button" aria-label={t(searchOpen ? 'Tutup pencarian' : 'Buka pencarian')} aria-expanded={searchOpen} aria-controls="workspace-search" onClick={() => setSearchOpen(value => !value)}>{searchOpen ? <X size={18} /> : <Search size={18} />}</button><div className="workspace-search-wrap"><label className={`global-search ${searchOpen ? 'mobile-search-open' : ''}`}><Search size={17} /><input id="workspace-search" ref={globalSearchRef} aria-label={t('Cari data')} placeholder={t('Cari perusahaan, proyek, invoice...')} value={globalSearchQuery} onFocus={() => setSearchOpen(true)} onChange={event => { setGlobalSearchQuery(event.target.value); setSearchOpen(true) }} onKeyDown={event => { if (event.key === 'Escape') { setSearchOpen(false); setGlobalSearchQuery('') } }} /><kbd>Ctrl K</kbd></label>{searchOpen && globalSearchQuery.trim() && <div className="workspace-search-results" role="listbox" aria-label={t('Hasil pencarian')}>{globalSearchGroups.length ? globalSearchGroups.map(group => <section key={group.type}><strong>{t(group.type)}</strong>{group.items.map(item => <button key={`${group.section}-${item.title}`} role="option" aria-selected="false" onClick={() => selectGlobalSearchResult(group.section, item)}><span>{item.title}</span><small>{item.detail}</small></button>)}</section>) : <p>{t('Tidak ada hasil yang cocok.')}</p>}</div>}</div><div className="topbar-actions"><LanguageSwitcher /><ThemeToggle /><NotificationBell profileId={profile.id} onNavigate={onNavigate} onUnreadConsultationChange={onUnreadConsultationChange} /><div className="top-avatar navy">{initials}</div><button onClick={leave} aria-label={t('Keluar')}><LogOut size={18} /></button></div></header>
        <div className="portal-content employee-content">
          <PageHeader eyebrow={active === 'Dashboard' ? `${t(roleLabel).toUpperCase()} · ${t('DASHBOARD')}` : `${t('WORKSPACE')} · ${t(active).toUpperCase()}`} title={active === 'Dashboard' ? t('Ringkasan Bisnis') : t(active)} description={active === 'Dashboard' ? t('Prioritas operasional dan metrik tim.') : t('Kelola dan pantau data {section} workspace.', { section: t(active.toLocaleLowerCase('id')) })} breadcrumb={[t('Workspace'), t(active)]} actions={<div className="heading-actions">{active === 'Proyek' && canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />{t('Buat proyek')}</button>}{active === 'Finance' && canCreateInvoice && <button className="primary-button" onClick={onCreateInvoice}><Plus size={15} />{t('Buat invoice')}</button>}</div>} />
          <BusinessLoadState loading={businessLoading} error={businessError} onRetry={onRetry} />
          {active === 'Dashboard' && <>
            {!isAdmin && <section className="dashboard-welcome"><div className="welcome-mark"><TrendingUp size={23} /></div><div className="welcome-copy"><span>{formatDateForLanguage(dashboardDay, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {t('IKHTISAR EKSEKUTIF')}</span><h2>{t('Halo,')} {displayName}</h2></div><div className="welcome-actions">{canCreateProject && <button className="primary-button" onClick={onCreateProject}><Plus size={15} />{t('Buat proyek')}</button>}{canCreateInvoice && <button className="secondary-button" onClick={onCreateInvoice}><Plus size={15} />{t('Buat invoice')}</button>}</div></section>}
            {isAdmin && <section className="admin-action-center" aria-labelledby="admin-action-heading">
              <header><span className="admin-action-center-icon"><Clock3 size={22} /></span><div><span>{t('PRIORITAS KERJA')}</span><h2 id="admin-action-heading">{t('Perlu tindakan hari ini')}</h2><p>{t('Mulai dari hal yang membutuhkan perhatian tim.')}</p></div><strong>{visibleTodayActions.reduce((sum, item) => sum + item.count, 0)}</strong></header>
              {adminDashboardLoading || businessLoading
                ? <Skeleton rows={3} label={t('Memeriksa pekerjaan yang perlu ditindaklanjuti')} />
                : adminDashboardError || businessError
                  ? <div className="admin-action-error" role="alert"><span>{t('Ringkasan tindakan gagal dimuat. Coba muat ulang data.')}</span><button type="button" onClick={() => { void onRetry(); void onRefreshAdminDashboard() }}>{t('Coba lagi')}</button></div>
                  : visibleTodayActions.length
                    ? <div className="admin-action-items">{visibleTodayActions.map(item => {
                      const Icon = item.icon
                      return <article key={item.key}><span className={`admin-action-type ${item.tone}`}><Icon size={18} /></span><div><strong>{t(item.title)}</strong><p>{t(item.detail)}</p></div><b>{item.count}</b><button type="button" onClick={() => setActive(item.section)}>{t(item.action)}<ArrowRight size={15} /></button></article>
                    })}</div>
                    : <div className="admin-all-clear"><CircleCheck size={23} /><div><strong>{t('Semua beres')}</strong><span>{t('Tidak ada tindakan mendesak yang perlu dikerjakan saat ini.')}</span></div></div>}
            </section>}
            {isAdmin ? adminDashboardLoading
              ? <DashboardSkeleton count={4} />
              : adminDashboardError
                ? <ErrorState message={t('Statistik dashboard gagal dimuat. Periksa koneksi lalu coba lagi.')} onRetry={onRefreshAdminDashboard} />
                : <section className="employee-kpis admin-dashboard-kpis"><button type="button" onClick={() => setActive('Konsultasi')}><span><MessageCircle size={18} /></span><small>{t('Konsultasi baru')}</small><strong>{adminDashboard?.newConsultationCount ?? 0}</strong></button><button type="button" onClick={() => setActive('Support')}><span><TicketCheck size={18} /></span><small>{t('Tiket terbuka')}</small><strong>{activeTicketCount}</strong></button><button type="button" onClick={() => setActive('Finance')}><span><WalletCards size={18} /></span><small>{t('Invoice pending')}</small><strong>{pendingInvoiceCount}</strong></button><button type="button" onClick={() => setActive('Proyek')}><span><BriefcaseBusiness size={18} /></span><small>{t('Proyek aktif')}</small><strong>{statusTotal(adminDashboard?.projectStatus, 'active') + statusTotal(adminDashboard?.projectStatus, 'on_hold')}</strong></button></section>
              : <section className="employee-kpis"><article><div><span>{t('Perusahaan')}</span><strong>{businessData.companies.length}</strong><small className="up">{t('Perusahaan aktif')}</small></div><Users size={21} /></article><article><div><span>{t('Quotation terkirim')}</span><strong>{businessData.quotations.filter(quotation => quotation.status === 'sent').length}</strong><small className="up">{t('Menunggu respons')}</small></div><FileText size={21} /></article><article><div><span>{t('Proyek berjalan')}</span><strong>{activeProjects.length}</strong><small className="danger">{delayedProjects.length} {t('melewati target')}</small></div><BriefcaseBusiness size={21} /></article><article><div><span>{t('Outstanding')}</span><strong>{formatCurrency(outstandingTotal)}</strong><small className="up">{outstandingInvoices.length} {t('invoice belum lunas')}</small></div><WalletCards size={21} /></article></section>}
            <section className={`proposal-summary-card ${isAdmin ? 'admin-proposal-summary' : ''}`}><header><div><span>{t('PROPOSAL & PENAWARAN')}</span><h2>{t('Ringkasan proposal')}</h2></div><button type="button" onClick={() => setActive('Proposal')}>{t('Detail proposal')} <ArrowRight size={15} /></button></header><strong className="proposal-summary-total">{formatCurrency(quotationValueTotal)} <small>{t('total nilai')}</small></strong><div className="proposal-summary-statuses">{quotationsByStatus.map(({ value, label, count }, index) => <div key={value}><i style={{ background: quotationStatusColors[index] }} /><span>{t(label)}</span><strong>{count}</strong></div>)}</div></section>
            {!isAdmin && <section className="panel data-panel"><div className="panel-head"><div><span>{t('PROJECT DELIVERY')}</span><h2>{t('Proyek terbaru')}</h2></div><button onClick={() => setActive('Proyek')}>{t('Semua proyek')} <ArrowRight size={14} /></button></div><ProjectTable projects={businessData.projects.slice(0, 3)} canManage={canManageProject} onManage={onManageProject} /></section>}
            {isAdmin && <details className="admin-dashboard-insights">
              <summary className="admin-dashboard-heading"><div><span>{t('ANALITIK & AKTIVITAS')}</span><h2>{t('Tren dan aktivitas terbaru')}</h2></div><ChevronDown size={18} /></summary>
              {adminDashboardLoading
                ? <DashboardSkeleton count={4} />
                : adminDashboardError
                  ? <div className="dashboard-inline-error" role="alert">{t('Data analitik gagal dimuat. Coba muat ulang ringkasan.')}</div>
                  : <>
                    <div className="dashboard-chart-grid">
                      <StatusChart title="Proyek berdasarkan status" rows={adminDashboard?.projectStatus || []} labels={{ active: 'Aktif', on_hold: 'Ditahan', completed: 'Selesai', cancelled: 'Dibatalkan' }} colors={['#3978b6','#d19a48','#3b9a78','#a7b3c2']} />
                      <StatusChart title="Invoice berdasarkan status" rows={adminDashboard?.invoiceStatus || []} labels={{ unpaid: 'Belum dibayar', pending_verification: 'Menunggu verifikasi', paid: 'Lunas', overdue: 'Terlambat', cancelled: 'Dibatalkan' }} colors={['#3978b6','#d19a48','#3b9a78','#c86666','#a7b3c2']} />
                      <StatusChart title="Tiket berdasarkan status" rows={supportStatuses} labels={{ open: 'Baru', in_progress: 'Ditangani', waiting_customer: 'Menunggu pelanggan', resolved: 'Selesai', closed: 'Ditutup' }} colors={['#3978b6','#4c8fc1','#d19a48','#3b9a78','#a7b3c2']} />
                      <StatusChart title="Tiket berdasarkan prioritas" rows={supportPriorities} labels={{ low: 'Rendah', normal: 'Normal', high: 'Tinggi', urgent: 'Urgent' }} colors={['#7fa6c8','#4c8fc1','#d19a48','#c86666']} />
                    </div>
                    <article className="panel consultation-trend-card"><header><div><h3>{t('Konsultasi dalam 30 hari terakhir')}</h3><span>{t('Jumlah permintaan per hari')}</span></div><MessageCircle size={19} /></header>
                      {!consultationDays.some(item => item.total) ? <DashboardEmpty>Tidak ada permintaan konsultasi dalam 30 hari terakhir.</DashboardEmpty> : <><div className="consultation-trend-chart" role="img" aria-label={t('Grafik jumlah konsultasi per hari selama 30 hari terakhir')}>{consultationDays.map(item => <div key={item.date} title={`${item.date}: ${item.total}`}><i style={{ height: `${item.total ? Math.max(4, item.total / maxConsultationsPerDay * 100) : 0}%` }} /></div>)}</div><div className="consultation-trend-axis"><span>{t('30 hari lalu')}</span><span>{t('Hari ini')}</span></div></>}
                    </article>
                    <section className="panel admin-activity-panel"><div className="panel-head"><div><span>{t('JEJAK PERUBAHAN')}</span><h2>{t('Aktivitas terbaru')}</h2></div><Activity size={18} /></div><ActivityFeed items={adminDashboard?.activity || []} loading={adminDashboardLoading} error={adminDashboardError ? t('Aktivitas terbaru gagal dimuat.') : ''} emptyText="Audit log dan notifikasi terbaru akan tampil di sini." /></section>
                  </>}
            </details>}
          </>}
          {active === 'CRM' && <section className="panel data-panel"><div className="panel-head"><div><span>{t('CRM PERUSAHAAN')}</span><h2>{visibleCompanies.length} {t('perusahaan')}</h2></div></div><FilterBar query={query} onQueryChange={onSearch} searchPlaceholder={t('Cari perusahaan...')} status={statusFilter} onStatusChange={onStatusFilter} statuses={[{ value: 'active', label: t('Aktif') }, { value: 'inactive', label: t('Tidak aktif') }]} sortOptions={[{ value: 'asc', label: t('Nama A–Z') }, { value: 'desc', label: t('Nama Z–A') }]} sortOrder={sortOrder} onSortChange={onSortOrder} /><CompanyTable companies={rowsForPage(visibleCompanies)} businessData={businessData} /><TablePagination page={pageForRows(visibleCompanies)} pageCount={pageCount(visibleCompanies)} onChange={setPage} total={visibleCompanies.length} /></section>}
          {active === 'Proposal' && <section className="panel data-panel"><div className="panel-head"><div><span>{t('PROPOSAL & PENAWARAN')}</span><h2>{visibleQuotations.length} {t('proposal')}</h2></div></div><FilterBar query={query} onQueryChange={onSearch} searchPlaceholder={t('Cari proposal...')} status={statusFilter} onStatusChange={onStatusFilter} statuses={quotationStatuses} sortOptions={[{ value: 'asc', label: t('Terlama') }, { value: 'desc', label: t('Terbaru') }]} sortOrder={sortOrder} onSortChange={onSortOrder} /><QuotationTable quotations={rowsForPage(visibleQuotations)} /><TablePagination page={pageForRows(visibleQuotations)} pageCount={pageCount(visibleQuotations)} onChange={setPage} total={visibleQuotations.length} /></section>}
          {active === 'Finance' && <section className="panel data-panel"><div className="panel-head"><div><span>{t('KEUANGAN')}</span><h2>{visibleInvoices.length} {t('invoice')} · {formatCurrency(outstandingTotal)} {t('Belum lunas')}</h2></div></div><FilterBar query={query} onQueryChange={onSearch} searchPlaceholder={t('Cari invoice...')} status={statusFilter} onStatusChange={onStatusFilter} statuses={invoiceStatusOptions} sortOptions={[{ value: 'asc', label: t('Jatuh tempo terdekat') }, { value: 'desc', label: t('Jatuh tempo terjauh') }]} sortOrder={sortOrder} onSortChange={onSortOrder} /><InvoiceTable invoices={rowsForPage(visibleInvoices)} canReviewPayments={profile.role === 'finance' || isAdmin} reviewBusyId={paymentBusy} onReviewPayment={onPaymentReview} onDownloadProof={onProofDownload} /><TablePagination page={pageForRows(visibleInvoices)} pageCount={pageCount(visibleInvoices)} onChange={setPage} total={visibleInvoices.length} /></section>}
          {active === 'Support' && <SupportCenter profile={profile} role={profile.role} companyId={company?.id} selectedTicketId={new URLSearchParams(search).get('ticket') || ''} onNavigate={onNavigate} />}
          {active === 'Proyek' && <><section className="panel data-panel"><div className="panel-head"><div><span>{t('DELIVERY')}</span><h2>{visibleProjects.length} {t('proyek implementasi')}</h2></div></div><FilterBar query={query} onQueryChange={onSearch} searchPlaceholder={t('Cari proyek...')} status={statusFilter} onStatusChange={onStatusFilter} statuses={projectStatusOptions} sortOptions={[{ value: 'asc', label: t('Target terdekat') }, { value: 'desc', label: t('Target terjauh') }]} sortOrder={sortOrder} onSortChange={onSortOrder} /><ProjectTable projects={rowsForPage(visibleProjects)} canManage={canManageProject} onManage={onManageProject} /><TablePagination page={pageForRows(visibleProjects)} pageCount={pageCount(visibleProjects)} onChange={setPage} total={visibleProjects.length} /></section><section className="panel data-panel"><div className="panel-head"><div><span>{t('KEPUTUSAN PELANGGAN')}</span><h2>{t('Riwayat approval proyek')}</h2></div></div><ApprovalTable approvals={businessData.approvals} projects={businessData.projects} /></section></>}
          {active === 'Konsultasi' && <ConsultationCenter profile={profile} role={profile.role} search={search} conversationId={conversationId} onNavigate={onNavigate} />}
          {active === 'Laporan' && <section className="panel module-summary"><div className="metric-icon blue"><BarChart3 size={20} /></div><h2>{t('Ringkasan laporan')}</h2><p>{t('{companies} perusahaan, {projects} proyek, {quotations} quotation, dan {invoices} invoice tercatat.', { companies: businessData.companies.length, projects: businessData.projects.length, quotations: businessData.quotations.length, invoices: businessData.invoices.length })}</p></section>}
          {active === 'Admin' && (profile.role === 'super_admin'
            ? <SuperAdminPanel businessData={businessData} adminDashboard={adminDashboard} loading={businessLoading || adminDashboardLoading} error={businessError || adminDashboardError} onRetry={() => { void onRetry(); void onRefreshAdminDashboard() }} />
            : <section className="panel module-summary"><div className="metric-icon blue"><Settings size={20} /></div><h2>{t('Pengaturan workspace')}</h2><p>{t('Pengelolaan akun dan hak akses dilakukan melalui Supabase. Data yang terlihat di workspace ini mengikuti role dan kebijakan akses akun Anda.')}</p></section>)}
        </div>
      </main>
    </div>
  )
}

export default function PortalWorkspace({ profile, company, roleLabel, path, search, onNavigate, onSignOut, logoutError }) {
  useI18n()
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
  const displayName = profile.full_name || profile.email || t('Pengguna')
  const initials = getInitials(displayName)
  const companyId = company?.id
  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin'
  const activityLoading = customerActivityLoading
  const activityError = profile.role === 'customer' && !companyId
    ? t('Akun customer belum terhubung ke perusahaan; aktivitas tidak dapat dimuat.')
    : customerActivityError

  const refreshAdminDashboard = useCallback(async () => {
    if (!isAdmin) return
    setAdminDashboardLoading(true)
    setAdminDashboardError('')
    try {
      setAdminDashboard(await loadAdminDashboardData(profile.id))
    } catch (loadError) {
      setAdminDashboardError(loadError?.message || t('Dashboard admin gagal dimuat dari Supabase.'))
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
      setBusinessError(loadError?.message || t('Terjadi kesalahan saat memuat data bisnis.'))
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
      notify(t(decision === 'approved' ? 'Approval berhasil disetujui.' : 'Approval berhasil ditolak.'))
      await refreshBusinessData()
    } catch (decisionError) {
      notify(t('Keputusan approval gagal disimpan: {error}', { error: decisionError?.message || t('Terjadi kesalahan.') }))
    } finally {
      setApprovalBusyId('')
    }
  }
  const handleBusinessDialogSaved = async result => {
    const refreshed = await refreshBusinessData()
    if (!refreshed) {
      const message = result === 'deleted'
        ? t('Proyek berhasil dihapus, tetapi daftar terbaru gagal dimuat. Coba muat ulang data.')
        : t('Data berhasil dikirim, tetapi daftar terbaru gagal dimuat. Coba muat ulang data.')
      throw new Error(message)
    }
    await refreshAdminDashboard()
    notify(t(result === 'deleted' ? 'Proyek berhasil dihapus.' : 'Data berhasil disimpan.'))
  }
  const handleSubmitPayment = async payment => {
    if (!paymentInvoice) return
    setPaymentBusy(paymentInvoice.id)
    try {
      await submitPaymentProof({ invoice: paymentInvoice, ...payment })
      setPaymentInvoice(null)
      notify(t('Bukti pembayaran terkirim dan menunggu verifikasi Finance.'))
      await refreshBusinessData()
    } finally {
      setPaymentBusy('')
    }
  }
  const handlePaymentReview = async (payment, decision) => {
    const notes = decision === 'rejected'
      ? window.prompt(t('Alasan penolakan (opsional):'), '')
      : ''
    if (notes === null) return
    if (decision === 'verified' && !window.confirm(t('Verifikasi pembayaran ini dan tandai invoice sebagai lunas?'))) return
    setPaymentBusy(payment.id)
    try {
      await reviewPayment(payment.id, decision, notes)
      notify(t(decision === 'verified' ? 'Pembayaran diverifikasi dan invoice ditandai lunas.' : 'Bukti ditolak; invoice dikembalikan ke belum dibayar.'))
      await refreshBusinessData()
      await refreshAdminDashboard()
    } catch (reviewError) {
      notify(t('Pembayaran gagal diproses: {error}', { error: reviewError?.message || t('Terjadi kesalahan.') }))
    } finally {
      setPaymentBusy('')
    }
  }
  const handleProofDownload = async path => {
    const popup = window.open('about:blank', '_blank')
    if (!popup) {
      notify(t('Izinkan pop-up untuk membuka bukti pembayaran.'))
      return
    }
    popup.opener = null
    try {
      const signedUrl = await createPaymentProofUrl(path)
      popup.location.href = signedUrl
    } catch (downloadError) {
      popup.close()
      notify(t('Bukti pembayaran gagal dibuka: {error}', { error: downloadError?.message || t('Terjadi kesalahan.') }))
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