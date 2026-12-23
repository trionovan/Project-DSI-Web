import { useEffect } from 'react'
import {
  AlertCircle, CheckCircle2, ChevronDown, ChevronRight, CircleDot, Clock3, FileText,
  LoaderCircle, Search, X, XCircle,
} from 'lucide-react'
import { translateCurrent } from '../i18n.jsx'

const t = translateCurrent

export function Breadcrumb({ items = [] }) {
  if (!items.length) return null
  return <nav className="portal-breadcrumb" aria-label={t('Lokasi halaman')}>
    {items.map((item, index) => <span key={`${item}-${index}`}>
      {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
      <span aria-current={index === items.length - 1 ? 'page' : undefined}>{t(item)}</span>
    </span>)}
  </nav>
}

export function PageHeader({ eyebrow, title, description, actions, breadcrumb, className = '' }) {
  return <header className={`portal-page-header ${className}`.trim()}>
    {breadcrumb && <Breadcrumb items={breadcrumb} />}
    <div className="portal-page-header-content">
      <div>
        {eyebrow && <p>{t(eyebrow)}</p>}
        <h1>{t(title)}</h1>
        {description && <span>{t(description)}</span>}
      </div>
      {actions && <div className="portal-page-actions">{actions}</div>}
    </div>
  </header>
}

export function StatCard({ icon: Icon, label, value, detail, progress, tone = 'blue', href, onClick }) {
  const content = <>
    <span className={`portal-stat-icon ${tone}`}>{Icon && <Icon size={19} aria-hidden="true" />}</span>
    <span className="portal-stat-copy"><span>{t(label)}</span><strong>{value}</strong>{detail && <small>{t(detail)}</small>}{progress !== undefined && <span className="portal-stat-progress"><i style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} /></span>}</span>
    {href && <ChevronRight size={17} aria-hidden="true" />}
  </>
  if (href) return <a className="portal-stat-card" href={href}>{content}</a>
  if (onClick) return <button className="portal-stat-card" type="button" onClick={onClick}>{content}</button>
  return <article className="portal-stat-card">{content}</article>
}

const statusIcons = {
  active: CheckCircle2,
  approved: CheckCircle2,
  completed: CheckCircle2,
  paid: CheckCircle2,
  verified: CheckCircle2,
  resolved: CheckCircle2,
  closed: CheckCircle2,
  rejected: XCircle,
  cancelled: XCircle,
  overdue: AlertCircle,
  blocked: AlertCircle,
  unpaid: Clock3,
  pending: Clock3,
  pending_verification: Clock3,
  submitted: Clock3,
  in_progress: CircleDot,
  open: CircleDot,
}

export function StatusBadge({ status, label, className = '' }) {
  const Icon = statusIcons[status] || CircleDot
  const tone = ['paid', 'active', 'approved', 'completed', 'verified', 'resolved', 'accepted'].includes(status)
    ? 'paid'
    : ['delayed', 'overdue', 'blocked', 'rejected', 'cancelled'].includes(status)
      ? 'delayed'
      : ['review', 'pending', 'pending_verification', 'submitted', 'unpaid'].includes(status)
        ? 'review'
        : 'in-progress'
  return <em className={`status-badge ${tone} ${className}`}><Icon size={13} aria-hidden="true" /><span>{t(label)}</span></em>
}

export function DataTable({ children, label }) {
  return <div className="responsive-table" role="region" aria-label={t(label)} tabIndex={0}>{children}</div>
}

export function FilterBar({
  query = '',
  onQueryChange,
  searchPlaceholder = 'Cari data...',
  status = 'all',
  onStatusChange,
  statusPlaceholder = 'Semua status',
  statusAriaLabel = 'Filter status',
  statuses = [],
  sortOrder = 'asc',
  onSortChange,
  sortOptions = [],
  variant = 'default',
}) {
  return <div className={`customer-filter-bar${variant === 'stacked' ? ' is-stacked' : ''}`}>
    <label className="customer-filter-search">
      <Search size={16} aria-hidden="true" />
      <input value={query} onChange={event => onQueryChange?.(event.target.value)} placeholder={t(searchPlaceholder)} aria-label={t(searchPlaceholder)} />
      {query && <button type="button" onClick={() => onQueryChange?.('')} aria-label={t('Hapus pencarian')}><X size={15} /></button>}
    </label>
    <label className="customer-filter-select">
      <select aria-label={t(statusAriaLabel)} value={status} onChange={event => onStatusChange?.(event.target.value)}>
        <option value="all">{t(statusPlaceholder)}</option>
        {statuses.map(item => <option key={item.value} value={item.value}>{t(item.label)}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
    <label className="customer-filter-select">
      <select aria-label={t('Urutkan data')} value={sortOrder} onChange={event => onSortChange?.(event.target.value)}>
        {sortOptions.map(item => <option key={item.value} value={item.value}>{`${t('Urutkan')}: ${t(item.label)}`}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  </div>
}

export function EmptyState({ icon: Icon = FileText, title, description, action }) {
  return <div className="portal-empty-state">
    <span>{Icon && <Icon size={23} aria-hidden="true" />}</span>
    <strong>{t(title)}</strong>
    {description && <p>{t(description)}</p>}
    {action}
  </div>
}

export function ErrorState({ message, onRetry }) {
  return <div className="portal-error-state" role="alert">
    <AlertCircle size={19} aria-hidden="true" />
    <span>{t(message)}</span>
    {onRetry && <button className="table-action" type="button" onClick={onRetry}>{t('Coba lagi')}</button>}
  </div>
}

export function Skeleton({ rows = 3, label = 'Memuat data' }) {
  return <div className="portal-skeleton" role="status" aria-label={t(label)}>
    {Array.from({ length: rows }, (_, index) => <i key={index} />)}
    <span className="sr-only">{t(label)}</span>
  </div>
}

export function ConfirmDialog({ title, description, confirmLabel = 'Ya, lanjutkan', cancelLabel = 'Batal', busy = false, onConfirm, onCancel }) {
  useEffect(() => {
    const closeOnEscape = event => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [busy, onCancel])

  return <div className="portal-dialog-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) onCancel()
  }}>
    <section className="portal-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="portal-confirm-title" aria-describedby="portal-confirm-description">
      <button className="portal-dialog-close" type="button" aria-label={t('Tutup')} onClick={onCancel} disabled={busy}><X size={18} /></button>
      <span className="portal-confirm-icon"><AlertCircle size={21} aria-hidden="true" /></span>
      <h2 id="portal-confirm-title">{t(title)}</h2>
      <p id="portal-confirm-description">{t(description)}</p>
      <footer>
        <button className="secondary-button" type="button" onClick={onCancel} disabled={busy}>{t(cancelLabel)}</button>
        <button className="primary-button danger-button" type="button" onClick={onConfirm} disabled={busy}>
          {busy && <LoaderCircle size={15} className="portal-spin" aria-hidden="true" />}
          {busy ? t('Menyimpan...') : t(confirmLabel)}
        </button>
      </footer>
    </section>
  </div>
}

export function FormField({ label, hint, children, className = '' }) {
  return <label className={`portal-form-field ${className}`}>
    <span>{t(label)}</span>
    {children}
    {hint && <small>{t(hint)}</small>}
  </label>
}

export function Toast({ children, onClose, type = 'success' }) {
  return <div className={`toast-message ${type === 'error' ? 'auth-error-toast' : ''}`} role={type === 'error' ? 'alert' : 'status'}>
    {type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
    <span>{t(children)}</span>
    {onClose && <button onClick={onClose} aria-label={t('Tutup notifikasi')}><X size={15} /></button>}
  </div>
}
