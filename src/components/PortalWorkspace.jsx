import { useEffect, useState } from 'react'
import {
  ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, ChevronDown,
  ChevronRight, CircleCheck, Clock3, FileText, LayoutDashboard, LogOut, Menu, MessageCircle, Package,
  Plus, Search, Settings, TicketCheck, TrendingUp, Upload, Users, WalletCards, X,
} from 'lucide-react'
import ConsultationCenter, { NotificationBell } from './ConsultationCenter'
import { getPortalRoute, portalPagePath } from '../utils/portalRoutes'

const dashboardDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())

const seedData = {
  // TODO (PRD Part 2 session): Connect CRM leads to Supabase tables and services.
  leads: [
    { id: 'LD-1042', name: 'Budi Santoso', company: 'PT Sinar Elektronik', email: 'budi@sinar.co.id', source: 'Website', product: 'Kawasan Berikat', status: 'Qualified' },
    { id: 'LD-1041', name: 'Mei Chen', company: 'PT Bintang Packaging', email: 'mei@bintang.co.id', source: 'Referral', product: 'SEZ / KEK', status: 'Proposal' },
    { id: 'LD-1040', name: 'Dewi Anggraini', company: 'PT Garmen Jaya', email: 'dewi@garmen.co.id', source: 'WhatsApp', product: 'Gudang Berikat', status: 'Contacted' },
  ],
  // TODO (PRD Part 2 session): Connect support tickets and ticket workflows to Supabase.
  tickets: [
    { id: 'TKT-0281', company: 'PT Nusantara Tekstil', subject: 'Sinkronisasi data stok gudang', category: 'Warehouse', priority: 'High', status: 'In Progress', description: 'Data stok belum tersinkron setelah penyesuaian.' },
    { id: 'TKT-0280', company: 'PT Nusantara Tekstil', subject: 'Akses laporan bulanan', category: 'Reports', priority: 'Normal', status: 'Waiting for Customer', description: 'Mohon konfirmasi periode laporan yang dibutuhkan.' },
  ],
  // TODO (PRD Part 2 session): Connect invoices and payment verification to Supabase.
  invoices: [
    { id: 'INV-2026-0184', company: 'PT Nusantara Tekstil', amount: 187500000, due: '14 Des 2026', status: 'Unpaid', proof: '' },
    { id: 'INV-2026-0161', company: 'PT Nusantara Tekstil', amount: 125000000, due: '28 Nov 2026', status: 'Paid', proof: '' },
    { id: 'INV-2026-0148', company: 'PT Sinar Elektronik', amount: 95000000, due: '20 Des 2026', status: 'Unpaid', proof: '' },
  ],
  // TODO (PRD Part 2 session): Connect proposals and approval workflows to Supabase.
  proposals: [
    { id: 'PR-2026-088', company: 'PT Sinar Elektronik', title: 'Implementasi KABER', amount: 284000000, status: 'In Approval' },
    { id: 'PR-2026-087', company: 'PT Bintang Packaging', title: 'SEZ / H2H INSW', amount: 196000000, status: 'Sent' },
  ],
  // TODO (PRD Part 2 session): Connect projects, milestones, and progress to Supabase.
  projects: [
    { id: 'PRJ-026', company: 'PT Nusantara Tekstil', title: 'Implementasi esikatERP KABER', progress: 68, status: 'In Progress', due: '18 Des 2026', manager: 'SA' },
    { id: 'PRJ-025', company: 'PT Sinar Elektronik', title: 'Integrasi Existing ERP', progress: 42, status: 'Delayed', due: '29 Des 2026', manager: 'RK' },
    { id: 'PRJ-024', company: 'PT Bintang Packaging', title: 'SEZ / H2H INSW', progress: 81, status: 'Review', due: '11 Des 2026', manager: 'DN' },
  ],
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString().slice(-6)}`
}

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

function getInitials(value) {
  const parts = (value || '').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'U'
}

function Logo({ inverse = false }) {
  return <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="esikatERP by DSI"><div className="brand-mark"><span /></div><div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div></div>
}

function Modal({ type, onClose, onSubmit, invoices, selectedInvoiceId, customerMode, defaultCompany }) {
  const titles = {
    request: 'Jadwalkan konsultasi',
    lead: 'Tambah lead baru',
    ticket: 'Buat tiket support',
    proposal: 'Buat proposal',
    invoice: 'Buat invoice',
    project: 'Buat proyek',
    proof: 'Unggah bukti pembayaran',
  }
  const isLead = type === 'lead' || type === 'request'
  const handleSubmit = event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSubmit(Object.fromEntries(form.entries()))
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <section className="app-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header><div><span>ESIKATERP · DSI</span><h2 id="modal-title">{titles[type]}</h2></div><button onClick={onClose} aria-label="Tutup"><X size={19} /></button></header>
        <form onSubmit={handleSubmit}>
          {isLead && <>
            <label>Nama PIC<input name="name" required placeholder="Nama lengkap" autoFocus /></label>
            <label>Nama perusahaan<input name="company" required placeholder="PT ..." /></label>
            <div className="form-row"><label>Email<input name="email" type="email" required placeholder="nama@perusahaan.co.id" /></label><label>Nomor telepon<input name="phone" type="tel" placeholder="+62" /></label></div>
            <label>Paket yang diminati<select name="product" defaultValue="Kawasan Berikat"><option>Kawasan Berikat</option><option>Gudang Berikat</option><option>SEZ / KEK</option><option>Integrasi Existing System</option><option>Konsultasi umum</option></select></label>
            {type === 'lead' && <label>Sumber lead<select name="source" defaultValue="Sales"><option>Sales</option><option>Website</option><option>WhatsApp</option><option>WeChat</option><option>Referral</option></select></label>}
            <label>Kebutuhan / catatan<textarea name="message" rows="3" placeholder="Ceritakan kebutuhan perusahaan Anda" /></label>
          </>}
          {type === 'ticket' && <>
            {!customerMode && <label>Perusahaan<input name="company" required defaultValue={defaultCompany} /></label>}
            <label>Subjek<input name="subject" required placeholder="Ringkasan kendala" autoFocus /></label>
            <div className="form-row"><label>Kategori<select name="category"><option>Warehouse</option><option>Reports</option><option>Production</option><option>Customs</option><option>Other</option></select></label><label>Prioritas<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label></div>
            <label>Deskripsi<textarea name="description" rows="4" required placeholder="Jelaskan masalah dan langkah yang sudah dicoba" /></label>
          </>}
          {type === 'proof' && <>
            <label>Pilih invoice<select name="invoiceId" defaultValue={selectedInvoiceId || invoices.find(item => item.status === 'Unpaid')?.id}>{invoices.filter(item => item.status === 'Unpaid').map(item => <option key={item.id} value={item.id}>{item.id} · {formatCurrency(item.amount)}</option>)}</select></label>
            <label>File bukti transfer<input name="proof" type="file" accept=".pdf,.png,.jpg,.jpeg" required /></label>
            <p className="form-hint">Format PDF/JPG/PNG, maksimal 5 MB. Prototipe hanya menyimpan nama file sementara di sesi ini.</p>
          </>}
          {type === 'proposal' && <>
            <label>Nama perusahaan<input name="company" required placeholder="PT ..." autoFocus /></label>
            <label>Judul proposal<input name="title" required placeholder="Implementasi ..." /></label>
            <label>Nilai proposal (Rp)<input name="amount" type="number" min="1" required placeholder="250000000" /></label>
          </>}
          {type === 'invoice' && <>
            <label>Nama perusahaan<input name="company" required placeholder="PT ..." autoFocus /></label>
            <label>Nilai tagihan (Rp)<input name="amount" type="number" min="1" required placeholder="125000000" /></label>
            <label>Jatuh tempo<input name="due" type="date" required /></label>
          </>}
          {type === 'project' && <>
            <label>Nama perusahaan<input name="company" required placeholder="PT ..." autoFocus /></label>
            <label>Nama proyek<input name="title" required placeholder="Implementasi ..." /></label>
            <label>Deadline<input name="due" type="date" required /></label>
          </>}
          <footer><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button type="submit" className="primary-button">{type === 'request' ? 'Kirim permintaan' : type === 'proof' ? 'Kirim untuk verifikasi' : 'Simpan'}</button></footer>
        </form>
      </section>
    </div>
  )
}

function TableEmpty({ children }) {
  return <div className="empty-state"><FileText size={23} /><strong>{children}</strong><span>Data yang Anda tambahkan akan muncul di sini.</span></div>
}

function InvoiceRows({ invoices }) {
  return <div className="invoice-list">{invoices.map(item => <article key={item.id}><div><span>{item.id}</span><strong>{formatCurrency(item.amount)}</strong></div><div><small>{item.due}</small><em className={item.status === 'Paid' ? 'green' : item.status === 'Pending Verification' ? 'blue' : 'yellow'}>{item.status}</em></div></article>)}</div>
}

function InvoiceTable({ invoices, onProof }) {
  if (!invoices.length) return <TableEmpty>Belum ada invoice</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nomor invoice</th><th>Perusahaan</th><th>Jatuh tempo</th><th>Jumlah</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{invoices.map(item => <tr key={item.id}><td><b>{item.id}</b></td><td>{item.company}</td><td>{item.due}</td><td>{formatCurrency(item.amount)}</td><td><em className={`status-badge ${item.status === 'Paid' ? 'paid' : item.status === 'Pending Verification' ? 'review' : 'delayed'}`}>{item.status}</em></td><td>{item.status === 'Unpaid' ? <button className="table-action" onClick={() => onProof(item.id)}>Unggah bukti</button> : item.proof ? <small>{item.proof}</small> : <span>—</span>}</td></tr>)}</tbody></table></div>
}

function TicketTable({ tickets, onStatus, customer = false }) {
  if (!tickets.length) return <TableEmpty>Belum ada tiket</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>ID</th><th>Subjek</th><th>Kategori</th><th>Prioritas</th><th>Status</th>{!customer && <th>Perusahaan</th>}</tr></thead><tbody>{tickets.map(ticket => <tr key={ticket.id}><td><b>{ticket.id}</b></td><td><strong>{ticket.subject}</strong><small className="cell-subtitle">{ticket.description}</small></td><td>{ticket.category}</td><td>{ticket.priority}</td><td>{customer ? <em className="status-badge in-progress">{ticket.status}</em> : <select className="inline-select" value={ticket.status} onChange={event => onStatus(ticket.id, event.target.value)}><option>Open</option><option>Assigned</option><option>In Progress</option><option>Waiting for Customer</option><option>Escalated</option><option>Resolved</option><option>Closed</option></select>}</td>{!customer && <td>{ticket.company}</td>}</tr>)}</tbody></table></div>
}

function ProjectTable({ projects }) {
  if (!projects.length) return <TableEmpty>Belum ada proyek</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Perusahaan</th><th>Nama proyek</th><th>Progress</th><th>Deadline</th><th>Status</th></tr></thead><tbody>{projects.map(project => <tr key={project.id}><td><b>{project.company}</b></td><td>{project.title}</td><td><div className="table-progress"><i style={{ width: `${project.progress}%` }} /><span>{project.progress}%</span></div></td><td>{project.due}</td><td><em className={`status-badge ${project.status === 'Delayed' ? 'delayed' : project.status === 'Review' ? 'review' : 'in-progress'}`}>{project.status}</em></td></tr>)}</tbody></table></div>
}

function usePortalSection(path, search, role, defaultSection, onNavigate) {
  const route = getPortalRoute(path)
  const params = new URLSearchParams(search)
  const hasConversationLink = params.has('conversation') || params.has('request')
  const active = hasConversationLink ? 'Konsultasi' : route?.section || defaultSection
  const setActive = section => onNavigate(portalPagePath(role, section))
  return [active, setActive, route?.conversationId || '']
}

function CustomerPortal({ data, company, roleLabel, onModal, onProof, onTicketStatus, leave, displayName, initials, profile, onNavigate, path, search }) {
  const [active, setActive, conversationId] = usePortalSection(path, search, profile.role, 'Beranda', onNavigate)
  const companyName = company?.name || 'Perusahaan belum terhubung'
  const companyInvoices = data.invoices.filter(item => item.company === companyName)
  const companyProjects = data.projects.filter(item => item.company === companyName)
  const companyTickets = data.tickets.filter(item => item.company === companyName)
  const activeProject = companyProjects[0]
  const nav = [[LayoutDashboard, 'Beranda'], [BriefcaseBusiness, 'Layanan'], [FileText, 'Kontrak'], [WalletCards, 'Billing'], [TrendingUp, 'Proyek'], [CalendarDays, 'Konsultasi'], [TicketCheck, 'Support'], [Package, 'Knowledge Base']]
  const openTicket = () => onModal('ticket')

  return (
    <div className="portal-layout customer">
      <aside className="portal-sidebar"><Logo /><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => setActive(label)}><Icon size={18} /><span>{label}</span></button>)}</nav><div className="sidebar-account"><div className="avatar">{initials}</div><div><strong>{companyName}</strong><span>{displayName} · {roleLabel}</span></div><ChevronDown size={15} aria-label="Perusahaan aktif" /></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" aria-label="Menu"><Menu size={20} /></button><div className="breadcrumb">Customer Portal <ChevronRight size={14} /><strong>{active}</strong></div><div className="topbar-actions"><button aria-label="Cari"><Search size={18} /></button><NotificationBell profileId={profile.id} onNavigate={onNavigate} /><div className="top-avatar">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content">
          <div className="page-heading"><div><p>PORTAL PELANGGAN · {companyName.toUpperCase()}</p><h1>{active === 'Beranda' ? <>Selamat datang kembali, <span>{displayName}</span></> : active}</h1></div>{active === 'Support' && <button className="primary-button" onClick={openTicket}><Plus size={16} />Buat Tiket</button>}</div>
          {active === 'Beranda' && <>
            <section className="customer-kpis"><article><div className="metric-icon blue"><Package size={19} /></div><div><span>Layanan Aktif</span><strong>3 Paket</strong></div><small>Valid sampai 2027</small></article><article><div className="metric-icon amber"><WalletCards size={19} /></div><div><span>Tagihan Belum Lunas</span><strong>{formatCurrency(companyInvoices.filter(item => item.status !== 'Paid').reduce((total, item) => total + item.amount, 0))}</strong></div><small className="warning">{companyInvoices.filter(item => item.status !== 'Paid').length} invoice</small></article><article><div className="metric-icon green"><TrendingUp size={19} /></div><div><span>Progres Implementasi</span><strong>{activeProject?.progress ?? 0}%</strong></div><div className="progress"><i style={{ width: `${activeProject?.progress ?? 0}%` }} /></div></article></section>
            <div className="customer-grid"><section className="panel project-panel"><div className="panel-head"><div><span>PROYEK AKTIF</span><h2>{activeProject?.title || 'Belum ada proyek'}</h2></div><button onClick={() => setActive('Proyek')}>Lihat Detail <ArrowRight size={14} /></button></div><div className="project-status"><span className="status-pill in-progress">{activeProject?.progress ?? 0}% selesai</span><strong>Tahap implementasi berjalan</strong></div><div className="timeline">{['Discovery', 'Design', 'Development', 'UAT', 'Go Live'].map((step, index) => <div className={index < 3 ? 'done' : index === 3 ? 'current' : ''} key={step}><b>{index < 3 ? <CircleCheck size={15} /> : index + 1}</b><span>{step}</span></div>)}</div><div className="approval-card"><div><Clock3 size={18} /><span><strong>Approval diperlukan</strong><small>Hasil UAT · Modul Warehouse</small></span></div><button onClick={() => setActive('Proyek')}>Review</button></div></section>
              <section className="panel invoice-panel"><div className="panel-head"><div><span>BILLING</span><h2>Invoice terbaru</h2></div><button onClick={() => setActive('Billing')}>Semua <ArrowRight size={14} /></button></div><InvoiceRows invoices={companyInvoices.slice(0, 3)} /></section></div>
          </>}
          {active === 'Billing' && <section className="panel data-panel"><div className="panel-head"><div><span>PEMBAYARAN</span><h2>Invoice perusahaan</h2></div><button className="primary-button" disabled={!companyInvoices.some(item => item.status === 'Unpaid')} onClick={() => onModal('proof')}><Upload size={15} />Unggah bukti</button></div><InvoiceTable invoices={companyInvoices} onProof={onProof} /></section>}
          {active === 'Support' && <section className="panel data-panel"><div className="panel-head"><div><span>DUKUNGAN</span><h2>Tiket support</h2></div><span>{companyTickets.length} tiket</span></div><TicketTable tickets={companyTickets} onStatus={onTicketStatus} customer /></section>}
          {active === 'Proyek' && <section className="panel data-panel"><div className="panel-head"><div><span>IMPLEMENTASI</span><h2>Proyek perusahaan</h2></div></div><ProjectTable projects={companyProjects} /></section>}
          {active === 'Konsultasi' && <ConsultationCenter profile={profile} role="customer" search={search} conversationId={conversationId} onNavigate={onNavigate} />}
          {['Layanan', 'Kontrak', 'Knowledge Base'].includes(active) && <section className="panel module-summary"><div className="metric-icon blue"><Package size={20} /></div><h2>{active}</h2><p>{active === 'Knowledge Base' ? 'Panduan penggunaan untuk modul esikatERP perusahaan Anda.' : 'Informasi ' + active.toLowerCase() + ' perusahaan tersedia di portal ini.'}</p><button className="secondary-button" onClick={() => setActive(active === 'Kontrak' ? 'Billing' : 'Beranda')}>Lihat informasi <ArrowRight size={15} /></button></section>}
        </div>
      </main>
    </div>
  )
}

function EmployeePortal({ data, company, roleLabel, displayName, initials, profile, unreadConsultationCount, setUnreadConsultationCount, onModal, onLeadStatus, onProposalStatus, onInvoiceStatus, onTicketStatus, onProjectProgress, leave, onNavigate, path, search }) {
  const [active, setActive, conversationId] = usePortalSection(path, search, profile.role, 'Dashboard', onNavigate)
  const [query, setQuery] = useState('')
  const nav = [[LayoutDashboard, 'Dashboard'], [Users, 'CRM'], [CalendarDays, 'Konsultasi'], [FileText, 'Proposal'], [WalletCards, 'Finance'], [BriefcaseBusiness, 'Proyek'], [TicketCheck, 'Support'], [BarChart3, 'Laporan'], [Settings, 'Admin']]
  const visibleLeads = data.leads.filter(item => `${item.name} ${item.company} ${item.email} ${item.status}`.toLowerCase().includes(query.toLowerCase()))
  const showCreate = ['CRM', 'Proposal', 'Finance', 'Proyek', 'Support'].includes(active)
  const createType = { CRM: 'lead', Proposal: 'proposal', Finance: 'invoice', Proyek: 'project', Support: 'ticket' }[active]
  const pipelineStatuses = ['New', 'Contacted', 'Qualified', 'Consulting', 'Proposal', 'Negotiation', 'Won', 'Lost']
  const qualifiedLeads = data.leads.filter(lead => ['Qualified', 'Consulting', 'Proposal', 'Negotiation', 'Won'].includes(lead.status)).length
  const leadQualityRate = data.leads.length ? Math.round(qualifiedLeads / data.leads.length * 100) : 0
  const activeProjects = data.projects.filter(project => project.status !== 'Completed')
  const delayedProjects = data.projects.filter(project => project.status === 'Delayed')
  const pendingApprovals = data.proposals.filter(proposal => proposal.status === 'In Approval').length
  const pendingVerifications = data.invoices.filter(invoice => invoice.status === 'Pending Verification').length

  return (
    <div className="portal-layout employee">
      <aside className="portal-sidebar employee-sidebar"><Logo inverse /><div className="sidebar-section">WORKSPACE</div><nav>{nav.map(([Icon, label]) => <button key={label} className={active === label ? 'active' : ''} onClick={() => setActive(label)}><Icon size={18} /><span>{label}</span>{label === 'Support' && <b>{data.tickets.filter(ticket => !['Closed', 'Resolved'].includes(ticket.status)).length}</b>}</button>)}</nav><div className="sidebar-account dark"><div className="avatar">{initials}</div><div><strong>{displayName}</strong><span>{roleLabel} · {company?.name || 'DSI'}</span></div><button onClick={leave} aria-label="Keluar"><LogOut size={16} /></button></div></aside>
      <main className="portal-main">
        <header className="portal-topbar employee-topbar"><label className="global-search"><Search size={17} /><input aria-label="Cari data" placeholder="Cari lead, proyek, invoice..." value={query} onChange={event => setQuery(event.target.value)} /><kbd>Ctrl K</kbd></label><div className="topbar-actions"><button aria-label="Aktivitas"><CircleCheck size={18} /></button><NotificationBell profileId={profile.id} onNavigate={onNavigate} onUnreadConsultationChange={setUnreadConsultationCount} /><div className="top-avatar navy">{initials}</div><button onClick={leave} aria-label="Keluar"><LogOut size={18} /></button></div></header>
        <div className="portal-content employee-content">
          <div className="page-heading"><div><p>{active === 'Dashboard' ? `${roleLabel.toUpperCase()} · DASHBOARD` : `WORKSPACE · ${active.toUpperCase()}`}</p><h1>{active === 'Dashboard' ? 'Ringkasan Bisnis' : active}</h1></div><div className="heading-actions"><button className="period-button">Desember 2026 <ChevronDown size={15} /></button>{showCreate && <button className="primary-button" onClick={() => onModal(createType)}><Plus size={15} />Buat Baru</button>}</div></div>
          {active === 'Dashboard' && <>
            <section className="dashboard-welcome"><div className="welcome-mark"><TrendingUp size={23} /></div><div className="welcome-copy"><span>{dashboardDate} · IKHTISAR EKSEKUTIF</span><h2>Halo, {displayName}</h2><p>Pantau pipeline penjualan, progres proyek, dan hal yang perlu ditindaklanjuti hari ini.</p></div><div className="welcome-actions"><button className="secondary-button" onClick={() => onModal('lead')}><Plus size={15} />Tambah lead</button><button className="primary-button" onClick={() => onModal('project')}><Plus size={15} />Buat proyek</button></div></section>
            <section className="employee-kpis"><article><div><span>Total Lead</span><strong>{data.leads.length}</strong><small className="up">Dalam pipeline</small></div><BarChart3 size={21} /></article><article><div><span>Lead Berkualitas</span><strong>{qualifiedLeads}</strong><small className="up">{leadQualityRate}% dari {data.leads.length} lead</small></div><TrendingUp size={21} /></article><article><div><span>Proyek Aktif</span><strong>{activeProjects.length}</strong><small className="danger">{delayedProjects.length} proyek terlambat</small></div><BriefcaseBusiness size={21} /></article><article><div><span>Outstanding</span><strong>{formatCurrency(data.invoices.filter(invoice => invoice.status !== 'Paid').reduce((total, invoice) => total + invoice.amount, 0))}</strong><small className="up">Dari invoice belum lunas</small></div><WalletCards size={21} /></article></section>
            <div className="employee-grid"><section className="panel pipeline-panel"><div className="panel-head"><div><span>SALES PIPELINE</span><h2>Lead berdasarkan status</h2></div><button onClick={() => setActive('CRM')}>Kelola CRM <ArrowRight size={14} /></button></div><div className="pipeline-counts">{pipelineStatuses.map(status => { const count = data.leads.filter(lead => lead.status === status).length; return <div key={status}><div className="pipeline-stage-heading"><span>{status}</span><strong>{count}</strong></div><div className="pipeline-stage-track"><i style={{ width: `${data.leads.length ? count / data.leads.length * 100 : 0}%` }} /></div></div> })}</div></section>
              <section className="panel action-panel"><div className="panel-head"><div><span>PERLU PERHATIAN</span><h2>Tugas yang perlu ditinjau</h2></div><b>{pendingApprovals + pendingVerifications + delayedProjects.length}</b></div><div className="action-list"><article><div className="action-icon"><FileText size={17} /></div><div><strong>Proposal menunggu approval</strong><span>{pendingApprovals} perlu tindakan</span></div><button onClick={() => setActive('Proposal')}>Buka</button></article><article><div className="action-icon amber"><WalletCards size={17} /></div><div><strong>Pembayaran perlu verifikasi</strong><span>{pendingVerifications} bukti transfer</span></div><button onClick={() => setActive('Finance')}>Buka</button></article><article><div className="action-icon red"><BriefcaseBusiness size={17} /></div><div><strong>Proyek perlu perhatian</strong><span>{delayedProjects.length} proyek terlambat</span></div><button onClick={() => setActive('Proyek')}>Buka</button></article>{(profile.role === 'admin' || profile.role === 'super_admin') && <article><div className="action-icon green"><MessageCircle size={17} /></div><div><strong>Permintaan konsultasi baru</strong><span>{unreadConsultationCount} belum dibaca</span></div><button onClick={() => setActive('Konsultasi')}>Buka</button></article>}</div></section></div>
            <section className="panel data-panel"><div className="panel-head"><div><span>PROJECT DELIVERY</span><h2>Proyek aktif</h2></div><button onClick={() => setActive('Proyek')}>Kelola proyek <ArrowRight size={14} /></button></div><ProjectTable projects={data.projects.slice(0, 3)} /></section>
          </>}
          {active === 'CRM' && <section className="panel data-panel"><div className="panel-head"><div><span>PIPELINE PENJUALAN</span><h2>{data.leads.length} lead · data demo sementara</h2></div></div>{visibleLeads.length ? <div className="responsive-table"><table><thead><tr><th>Nama / perusahaan</th><th>Email</th><th>Sumber</th><th>Paket</th><th>Status pipeline</th></tr></thead><tbody>{visibleLeads.map(lead => <tr key={lead.id}><td><b>{lead.name}</b><small className="cell-subtitle">{lead.company}</small></td><td>{lead.email}</td><td>{lead.source}</td><td>{lead.product}</td><td><select className="inline-select" value={lead.status} onChange={event => onLeadStatus(lead.id, event.target.value)}>{pipelineStatuses.map(status => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div> : <TableEmpty>Tidak ada lead yang cocok</TableEmpty>}</section>}
          {active === 'Proposal' && <section className="panel data-panel"><div className="panel-head"><div><span>PROPOSAL & APPROVAL</span><h2>Daftar proposal</h2></div></div><div className="responsive-table"><table><thead><tr><th>ID</th><th>Perusahaan</th><th>Lingkup</th><th>Nilai</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{data.proposals.map(proposal => <tr key={proposal.id}><td><b>{proposal.id}</b></td><td>{proposal.company}</td><td>{proposal.title}</td><td>{formatCurrency(proposal.amount)}</td><td><em className={`status-badge ${proposal.status === 'Approved' ? 'paid' : 'review'}`}>{proposal.status}</em></td><td>{proposal.status === 'In Approval' ? <div className="row-actions"><button className="table-action" onClick={() => onProposalStatus(proposal.id, 'Approved')}>Setujui</button><button className="table-action danger-action" onClick={() => onProposalStatus(proposal.id, 'Rejected')}>Tolak</button></div> : <span>—</span>}</td></tr>)}</tbody></table></div></section>}
          {active === 'Finance' && <section className="panel data-panel"><div className="panel-head"><div><span>FINANCE</span><h2>Invoice & verifikasi pembayaran</h2></div></div><div className="responsive-table"><table><thead><tr><th>Invoice</th><th>Perusahaan</th><th>Jumlah</th><th>Status</th><th>Bukti bayar</th><th>Tindakan</th></tr></thead><tbody>{data.invoices.map(invoice => <tr key={invoice.id}><td><b>{invoice.id}</b></td><td>{invoice.company}</td><td>{formatCurrency(invoice.amount)}</td><td><em className={`status-badge ${invoice.status === 'Paid' ? 'paid' : invoice.status === 'Pending Verification' ? 'review' : 'delayed'}`}>{invoice.status}</em></td><td>{invoice.proof || '—'}</td><td>{invoice.status === 'Pending Verification' ? <div className="row-actions"><button className="table-action" onClick={() => onInvoiceStatus(invoice.id, 'Paid')}>Verifikasi</button><button className="table-action danger-action" onClick={() => onInvoiceStatus(invoice.id, 'Unpaid')}>Tolak</button></div> : <span>—</span>}</td></tr>)}</tbody></table></div></section>}
          {active === 'Support' && <section className="panel data-panel"><div className="panel-head"><div><span>SUPPORT & SLA</span><h2>{data.tickets.length} tiket tercatat</h2></div></div><TicketTable tickets={data.tickets} onStatus={onTicketStatus} /></section>}
          {active === 'Proyek' && <section className="panel data-panel"><div className="panel-head"><div><span>DELIVERY</span><h2>Proyek implementasi</h2></div></div><div className="responsive-table"><table><thead><tr><th>Perusahaan</th><th>Proyek</th><th>Progress</th><th>PM</th><th>Deadline</th><th>Tindakan</th></tr></thead><tbody>{data.projects.map(project => <tr key={project.id}><td><b>{project.company}</b></td><td>{project.title}</td><td><div className="table-progress"><i style={{ width: `${project.progress}%` }} /><span>{project.progress}%</span></div></td><td><span className="mini-avatar">{project.manager}</span></td><td>{project.due}</td><td><button className="table-action" onClick={() => onProjectProgress(project.id)}>+5% progres</button></td></tr>)}</tbody></table></div></section>}
          {active === 'Konsultasi' && <ConsultationCenter profile={profile} role={profile.role} search={search} conversationId={conversationId} onNavigate={onNavigate} />}
          {['Laporan', 'Admin'].includes(active) && <section className="panel module-summary"><div className="metric-icon blue">{active === 'Admin' ? <Settings size={20} /> : <BarChart3 size={20} />}</div><h2>{active}</h2><p>{active === 'Admin' ? 'Konfigurasi dan pengelolaan akses tersedia setelah backend dan akun pengguna disiapkan.' : 'Ringkasan laporan demo mengikuti data contoh yang hanya tersedia selama sesi ini.'}</p></section>}
        </div>
      </main>
    </div>
  )
}

export default function PortalWorkspace({ profile, company, roleLabel, path, search, onNavigate, onSignOut, logoutError }) {
  const [data, setData] = useState(() => ({
    leads: [...seedData.leads],
    tickets: [...seedData.tickets],
    invoices: [...seedData.invoices],
    proposals: [...seedData.proposals],
    projects: [...seedData.projects],
  }))
  const [modal, setModal] = useState(null)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [toast, setToast] = useState('')
  const [unreadConsultationCount, setUnreadConsultationCount] = useState(0)
  const customer = profile.role === 'customer'
  const displayName = profile.full_name || profile.email || 'Pengguna'
  const initials = getInitials(displayName)

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = message => setToast(message)
  const update = (collection, id, changes) => setData(current => ({
    ...current,
    [collection]: current[collection].map(item => item.id === id ? { ...item, ...changes } : item),
  }))
  const saveForm = form => {
    if (modal === 'proof') {
      const file = form.proof
      if (!file || typeof file === 'string') {
        notify('Pilih file bukti pembayaran terlebih dahulu.')
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        notify('Ukuran file maksimal 5 MB.')
        return
      }
      if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
        notify('Gunakan file PDF, PNG, atau JPG.')
        return
      }
      update('invoices', form.invoiceId, { status: 'Pending Verification', proof: file.name })
      setModal(null)
      notify(`Bukti ${file.name} dikirim untuk verifikasi sementara.`)
      return
    }

    // TODO (future business-modules session): Persist the remaining demo forms with Supabase.
    if (modal === 'request' || modal === 'lead') {
      const lead = { ...form, id: createId('LD'), source: modal === 'request' ? 'Portal' : form.source, status: 'New', createdAt: new Date().toISOString() }
      setData(current => ({ ...current, leads: [lead, ...current.leads] }))
      setModal(null)
      notify(modal === 'request' ? 'Permintaan konsultasi tersimpan sementara.' : 'Lead tersimpan sementara.')
      return
    }
    if (modal === 'ticket') {
      const ticket = { ...form, id: createId('TKT'), company: customer ? company?.name : form.company, status: 'Open', createdAt: new Date().toISOString() }
      setData(current => ({ ...current, tickets: [ticket, ...current.tickets] }))
      setModal(null)
      notify('Tiket support tersimpan sementara.')
      return
    }
    if (modal === 'proposal') {
      const proposal = { ...form, id: createId('PR'), amount: Number(form.amount), status: 'In Approval' }
      setData(current => ({ ...current, proposals: [proposal, ...current.proposals] }))
      setModal(null)
      notify('Proposal menunggu approval sementara.')
      return
    }
    if (modal === 'invoice') {
      const invoice = { ...form, id: createId('INV'), amount: Number(form.amount), status: 'Unpaid', proof: '' }
      setData(current => ({ ...current, invoices: [invoice, ...current.invoices] }))
      setModal(null)
      notify('Invoice tersimpan sementara.')
      return
    }
    if (modal === 'project') {
      const project = { ...form, id: createId('PRJ'), progress: 0, status: 'In Progress', manager: getInitials(displayName) }
      setData(current => ({ ...current, projects: [project, ...current.projects] }))
      setModal(null)
      notify('Proyek tersimpan sementara.')
    }
  }
  const openProof = invoiceId => {
    setSelectedInvoiceId(invoiceId || '')
    setModal('proof')
  }
  const changeInvoiceStatus = (id, status) => {
    update('invoices', id, { status })
    notify(status === 'Paid' ? 'Pembayaran diverifikasi sementara.' : 'Invoice dikembalikan ke status belum lunas.')
  }
  const changeTicketStatus = (id, status) => {
    update('tickets', id, { status })
    notify(`Status tiket ${id} diperbarui menjadi ${status}.`)
  }
  const changeLeadStatus = (id, status) => {
    update('leads', id, { status })
    notify(`Status lead diperbarui menjadi ${status}.`)
  }
  const changeProposalStatus = (id, status) => {
    update('proposals', id, { status })
    notify(`Proposal ${status === 'Approved' ? 'disetujui' : 'ditolak'} sementara.`)
  }
  const changeProjectProgress = id => setData(current => ({
    ...current,
    projects: current.projects.map(project => project.id === id
      ? { ...project, progress: Math.min(100, project.progress + 5), status: project.progress + 5 >= 100 ? 'Completed' : project.status }
      : project),
  }))
  const leave = () => onSignOut()

  return <>
    {customer
      ? <CustomerPortal data={data} company={company} roleLabel={roleLabel} onModal={setModal} onProof={openProof} onTicketStatus={changeTicketStatus} leave={leave} displayName={displayName} initials={initials} profile={profile} onNavigate={onNavigate} path={path} search={search} />
      : <EmployeePortal data={data} company={company} roleLabel={roleLabel} displayName={displayName} initials={initials} profile={profile} unreadConsultationCount={unreadConsultationCount} setUnreadConsultationCount={setUnreadConsultationCount} onModal={setModal} onLeadStatus={changeLeadStatus} onProposalStatus={changeProposalStatus} onInvoiceStatus={changeInvoiceStatus} onTicketStatus={changeTicketStatus} onProjectProgress={changeProjectProgress} leave={leave} onNavigate={onNavigate} path={path} search={search} />}
    {modal && <Modal type={modal} onClose={() => setModal(null)} onSubmit={saveForm} invoices={customer ? data.invoices.filter(item => item.company === company?.name) : data.invoices} selectedInvoiceId={selectedInvoiceId} customerMode={customer} defaultCompany={company?.name || 'DSI'} />}
    {toast && <div className="toast-message" role="status"><CircleCheck size={17} />{toast}<button onClick={() => setToast('')} aria-label="Tutup notifikasi"><X size={15} /></button></div>}
    {logoutError && <div className="toast-message auth-error-toast" role="alert"><X size={17} />{logoutError}</div>}
  </>
}
