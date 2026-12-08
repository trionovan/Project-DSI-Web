import { useEffect, useState } from 'react'
import {
  ArrowRight, BarChart3, Bell, BriefcaseBusiness,
  CalendarDays, ChevronDown, ChevronRight, CircleCheck, Clock3, FileText,
  Globe2, LayoutDashboard, Menu, Package, Plus, Search,
  Settings, TicketCheck, TrendingUp, Upload, Users, WalletCards, X,
} from 'lucide-react'
import './index.css'
import './animations.css'

const STORAGE_KEY = 'dsi-ibp-demo-v1'
const dashboardDate = new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())
const seedData = {
  leads: [
    { id: 'LD-1042', name: 'Budi Santoso', company: 'PT Sinar Elektronik', email: 'budi@sinar.co.id', source: 'Website', product: 'Kawasan Berikat', status: 'Qualified' },
    { id: 'LD-1041', name: 'Mei Chen', company: 'PT Bintang Packaging', email: 'mei@bintang.co.id', source: 'Referral', product: 'SEZ / KEK', status: 'Proposal' },
    { id: 'LD-1040', name: 'Dewi Anggraini', company: 'PT Garmen Jaya', email: 'dewi@garmen.co.id', source: 'WhatsApp', product: 'Gudang Berikat', status: 'Contacted' },
  ],
  tickets: [
    { id: 'TKT-0281', company: 'PT Nusantara Tekstil', subject: 'Sinkronisasi data stok gudang', category: 'Warehouse', priority: 'High', status: 'In Progress', description: 'Data stok belum tersinkron setelah penyesuaian.' },
    { id: 'TKT-0280', company: 'PT Nusantara Tekstil', subject: 'Akses laporan bulanan', category: 'Reports', priority: 'Normal', status: 'Waiting for Customer', description: 'Mohon konfirmasi periode laporan yang dibutuhkan.' },
  ],
  invoices: [
    { id: 'INV-2026-0184', company: 'PT Nusantara Tekstil', amount: 187500000, due: '14 Des 2026', status: 'Unpaid', proof: '' },
    { id: 'INV-2026-0161', company: 'PT Nusantara Tekstil', amount: 125000000, due: '28 Nov 2026', status: 'Paid', proof: '' },
    { id: 'INV-2026-0148', company: 'PT Sinar Elektronik', amount: 95000000, due: '20 Des 2026', status: 'Unpaid', proof: '' },
  ],
  proposals: [
    { id: 'PR-2026-088', company: 'PT Sinar Elektronik', title: 'Implementasi KABER', amount: 284000000, status: 'In Approval' },
    { id: 'PR-2026-087', company: 'PT Bintang Packaging', title: 'SEZ / H2H INSW', amount: 196000000, status: 'Sent' },
  ],
  projects: [
    { id: 'PRJ-026', company: 'PT Nusantara Tekstil', title: 'Implementasi esikatERP KABER', progress: 68, status: 'In Progress', due: '18 Des 2026', manager: 'SA' },
    { id: 'PRJ-025', company: 'PT Sinar Elektronik', title: 'Integrasi Existing ERP', progress: 42, status: 'Delayed', due: '29 Des 2026', manager: 'RK' },
    { id: 'PRJ-024', company: 'PT Bintang Packaging', title: 'SEZ / H2H INSW', progress: 81, status: 'Review', due: '11 Des 2026', manager: 'DN' },
  ],
}

function readData() {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return seedData
  try {
    return { ...seedData, ...JSON.parse(saved) }
  } catch (error) {
    console.error('Data demo tersimpan tidak dapat dibaca:', error)
    return seedData
  }
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString().slice(-6)}`
}

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

function Logo({ inverse = false }) {
  return (
    <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="esikatERP by DSI">
      <div className="brand-mark"><span /></div>
      <div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div>
    </div>
  )
}

function Modal({ type, onClose, onSubmit, invoices, selectedInvoiceId, customerMode }) {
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
            {!customerMode && <label>Perusahaan<input name="company" required defaultValue="PT Nusantara Tekstil" /></label>}
            <label>Subjek<input name="subject" required placeholder="Ringkasan kendala" autoFocus /></label>
            <div className="form-row"><label>Kategori<select name="category"><option>Warehouse</option><option>Reports</option><option>Production</option><option>Customs</option><option>Other</option></select></label><label>Prioritas<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label></div>
            <label>Deskripsi<textarea name="description" rows="4" required placeholder="Jelaskan masalah dan langkah yang sudah dicoba" /></label>
          </>}
          {type === 'proof' && <>
            <label>Pilih invoice<select name="invoiceId" defaultValue={selectedInvoiceId || invoices.find(item => item.status === 'Unpaid')?.id}>{invoices.filter(item => item.status === 'Unpaid').map(item => <option key={item.id} value={item.id}>{item.id} · {formatCurrency(item.amount)}</option>)}</select></label>
            <label>File bukti transfer<input name="proof" type="file" accept=".pdf,.png,.jpg,.jpeg" required /></label>
            <p className="form-hint">Format PDF/JPG/PNG, maksimal 5 MB. Prototipe menyimpan nama file saja; file tidak dikirim ke server.</p>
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

const publicModules = [
  ['Reference', 'Centralized master data for products, suppliers, customers, units, locations, and system configuration.'],
  ['PPIC', 'Plan production requirements and schedules, then align material availability with demand.'],
  ['Warehouse', 'Track real-time inventory movements across locations with accurate stock control and traceability.'],
  ['Production', 'Monitor material usage, production output, and waste throughout the manufacturing process.'],
  ['Factory', 'Coordinate work centers, routing, manpower, and day-to-day shop-floor operations.'],
  ['Scrap', 'Record production remnants and analyze material loss to improve efficiency.'],
  ['Machinery & Non-Facility', 'Register machinery and monitor equipment usage, maintenance, and non-facility assets.'],
  ['Shipping', 'Manage deliveries, shipment documents, and distribution tracking.'],
  ['Approval Center', 'Route operational documents through clear, configurable approval workflows.'],
  ['Reports & Monitoring', 'See operational dashboards, performance reports, and business activity in one place.'],
  ['Accounting', 'Connect transactions across modules to support accurate financial reporting.'],
  ['Customs Document', 'Prepare and track customs documents for regulated manufacturing operations.'],
  ['Customs Reports', 'Generate goods-movement and customs reports with supporting traceability.'],
  ['H2H CEISA 4.0 & INSW', 'Connect customs document submission and regulatory reporting with CEISA 4.0 and INSW.'],
  ['Integration with Existing System', 'Synchronize esikatERP with existing company platforms and reduce duplicate data entry.'],
]

const publicProducts = [
  { title: 'esikatERP for Bonded Zone (KABER)', description: 'Integrated manufacturing ERP for Indonesian bonded-zone operations, customs compliance, and audit readiness.', features: ['14 integrated operational features', '7 customs reports', 'CEISA 4.0 and INSW integration options'] },
  { title: 'Integration with Existing System', description: 'Connect existing ERP environments to customs workflows and esikatERP capabilities.', features: ['Host-to-host integration', 'Data authorization', 'Customs documents and reports'] },
  { title: 'esikatERP for Special Economic Zone (SEZ / KEK)', description: 'Manufacturing operations and customs reporting for companies operating in Special Economic Zones.', features: ['Integrated operations', '4 customs reports', 'H2H INSW validation reports'] },
  { title: 'esikatERP for Bonded Warehouse (GB)', description: 'Inventory, receiving, and delivery controls for Indonesian bonded warehouse operations.', features: ['Warehouse and stock control', '3 customs reports', 'Documented goods movement'] },
]

const newsArticles = [
  { slug: 'compliance-strategic-advantage', category: 'INSIGHT', date: '03 Dec 2026', title: 'Beyond IT Inventory: Turning Customs Compliance into a Strategic Advantage', excerpt: 'A well-managed inventory system can do more than meet reporting requirements: it can strengthen control, visibility, and readiness for an audit.', theme: 'news-blue', read: '4 min read' },
  { slug: 'manufacturing-compliance-2027', category: 'COMPANY NEWS', date: '01 Dec 2026', title: 'esikatERP 2027: A Strategic Partner for Compliant Manufacturing', excerpt: 'How integrated manufacturing workflows can help Indonesian companies prepare for the next stage of operational growth.', theme: 'news-cyan', read: '3 min read' },
  { slug: 'bonded-zone-checklist', category: 'GUIDE', date: '26 Nov 2026', title: 'Getting Ready for a Bonded Zone: An IT Inventory Checklist', excerpt: 'A practical starting point for manufacturers reviewing their data, processes, and internal ownership before applying for a facility.', theme: 'news-sand', read: '5 min read' },
  { slug: 'goods-traceability', category: 'INSIGHT', date: '18 Nov 2026', title: 'From Imported Materials to Exported Goods: Why Traceability Matters', excerpt: 'Following every material movement helps teams connect shop-floor operations with accurate customs documentation.', theme: 'news-green', read: '4 min read' },
  { slug: 'h2h-ceisa-insw', category: 'GUIDE', date: '06 Nov 2026', title: 'Understanding Host-to-Host Integration for CEISA 4.0 and INSW', excerpt: 'An introduction to connected data exchange and how it can reduce repeated manual steps in customs workflows.', theme: 'news-blue', read: '6 min read' },
  { slug: 'audit-ready-operations', category: 'INSIGHT', date: '22 Oct 2026', title: 'Building Audit-Ready Operations One Process at a Time', excerpt: 'Consistent records, clear approvals, and reliable document histories help create a stronger foundation for audit preparation.', theme: 'news-cyan', read: '3 min read' },
]

const REVEAL_TARGETS = '.home-intro > *, .center-heading, .pillar-grid article, .home-products > *, .module-item, .public-product-card, .public-cta, .news-section-heading, .news-filters, .news-card, .news-preview .section-heading, .article-cover, .article-body > *'
const seenForReveal = new WeakSet()
let revealObserver = null

function getRevealObserver() {
  if (revealObserver) return revealObserver
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return
      const el = entry.target
      revealObserver.unobserve(el)
      el.dataset.reveal = 'show'
      setTimeout(() => {
        delete el.dataset.reveal
        el.style.removeProperty('--reveal-delay')
      }, 1500)
    })
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
  return revealObserver
}

function useScrollReveal(routeKey) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const observer = getRevealObserver()
    document.querySelectorAll(REVEAL_TARGETS).forEach(el => {
      if (seenForReveal.has(el)) return
      seenForReveal.add(el)
      const index = [...el.parentElement.children].filter(child => child.matches(REVEAL_TARGETS)).indexOf(el)
      el.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 90}ms`)
      el.dataset.reveal = 'hide'
      observer.observe(el)
    })
    return undefined
  }, [routeKey])
}

function useNavScroll() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      setScrolled(y > 24)
      const max = document.documentElement.scrollHeight - window.innerHeight
      const root = document.documentElement.style
      root.setProperty('--scroll-progress', max > 0 ? String(Math.min(1, y / max)) : '0')
      root.setProperty('--scroll-y', String(Math.min(y, 700)))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])
  return scrolled
}

function PublicWebsite({ path, navigate, openRequest, openLogin }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [language, setLanguage] = useState('EN')
  const [expandedModule, setExpandedModule] = useState('')
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [search, setSearch] = useState('')
  const scrolled = useNavScroll()          // <-- tambah ini (di bawah state search)
  const page = path === '/product' ? 'product' : path === '/news' ? 'news' : path.startsWith('/news/') ? 'article' : 'home'
  const article = newsArticles.find(item => path.endsWith(item.slug))
  const copy = {
    ID: { heroTitle: <>Satu sistem.<br /><em>Operasi lebih siap.</em></>, heroDescription: 'IT Inventory dan ERP untuk membantu manufaktur Indonesia menjalankan operasional yang tertib, patuh, dan siap audit.', request: 'Jadwalkan Konsultasi' },
    EN: { heroTitle: <>One system.<br /><em>Ready for what’s next.</em></>, heroDescription: 'IT Inventory and ERP for Indonesian manufacturers building efficient, compliant, audit-ready operations.', request: 'Book a Consultation' },
    CN: { heroTitle: <>统一系统。<br /><em>运营合规高效。</em></>, heroDescription: '为印尼制造企业提供 IT Inventory 与 ERP，助力高效运营、合规管理与审计准备。', request: '预约咨询' },
  }[language]
  const go = (event, destination) => {
    event.preventDefault()
    setMenuOpen(false)
    navigate(destination)
  }
  const articles = newsArticles.filter(item => (activeCategory === 'ALL' || item.category === activeCategory) && `${item.title} ${item.excerpt}`.toLowerCase().includes(search.toLowerCase()))
  useScrollReveal(`${page}|${activeCategory}|${search}`)

  return (
    <div className="public-page marketing-site">
      <header className={`public-nav marketing-nav ${page === 'home' ? 'home-nav' : ''} ${scrolled ? 'is-scrolled' : ''}`}>
        <a href="/" className="brand-link" onClick={event => go(event, '/')}><Logo /></a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Open navigation">{menuOpen ? <X /> : <Menu />}</button>
        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <a className={page === 'home' ? 'selected' : ''} href="/" onClick={event => go(event, '/')}>Home</a>
          <a className={page === 'product' ? 'selected' : ''} href="/product" onClick={event => go(event, '/product')}>Products</a>
          <a className={page === 'news' || page === 'article' ? 'selected' : ''} href="/news" onClick={event => go(event, '/news')}>News</a>
        </nav>
        <div className="nav-actions">
          <div className="login-menu">
            <button className="text-button" onClick={() => setLoginOpen(!loginOpen)}>Sign in <ChevronDown size={13} /></button>
            {loginOpen && <div className="login-dropdown"><button onClick={() => openLogin('Customer')}>Customer Portal</button><button onClick={() => openLogin('Employee')}>Employee Portal</button></div>}
          </div>
          <button className="primary-button" onClick={openRequest}>Request a demo <ArrowRight size={15} /></button>
          <label className="language"><Globe2 size={16} /><select aria-label="Language" value={language} onChange={event => setLanguage(event.target.value)}><option>EN</option><option>ID</option><option>CN</option></select><ChevronDown size={13} /></label>
        </div>
      </header>

      <main>
        {page === 'home' && <>
          <section className="marketing-hero home-hero">
            <div className="hero-orbs" aria-hidden="true"><i /><i /><i /></div>
            <div className="marketing-hero-copy">
              <span className="marketing-kicker">IT inventory & ERP for Indonesian manufacturers</span>
              <h1>{copy.heroTitle}</h1>
              <p>{copy.heroDescription}</p>
              <div className="marketing-hero-actions"><button className="primary-button large" onClick={openRequest}>{copy.request} <ArrowRight size={17} /></button><a href="/product" onClick={event => go(event, '/product')} className="hero-outline-button">Explore products <ArrowRight size={16} /></a></div>
            </div>
            <div className="hero-trust"><span>Operational solution</span><i /><span>Customs compliance</span><i /><span>Audit readiness</span></div>
            <a className="hero-scroll" href="#intro">Scroll to discover <span>↓</span></a>
          </section>
          <section className="home-intro marketing-container" id="intro"><div className="intro-label">Designed around your operation</div><div><h2>Manufacturing clarity,<br />from inventory to compliance.</h2><p>Connect operational processes and customs workflows in one integrated system designed for Indonesian manufacturers.</p><a href="/product" onClick={event => go(event, '/product')} className="inline-link">Discover esikatERP <ArrowRight size={15} /></a></div></section>
          <section className="home-pillars"><div className="marketing-container"><div className="center-heading"><span>Why esikatERP</span><h2>Confidence across every operation.</h2></div><div className="pillar-grid"><article><b>01</b><h3>Operational solution</h3><p>Bring planning, warehouse, production, shipping, and accounting into a connected workflow.</p></article><article><b>02</b><h3>Customs compliance</h3><p>Support bonded-zone, bonded-warehouse, and SEZ processes with integrated documents and reports.</p></article><article><b>03</b><h3>Audit readiness</h3><p>Improve traceability with consistent records, controlled approvals, and accessible histories.</p></article></div></div></section>
          <section className="home-products marketing-container"><div><span>One connected platform</span><h2>Explore the esikatERP product suite.</h2><p>From specialized facility packages to connections with your existing systems.</p></div><a href="/product" onClick={event => go(event, '/product')} className="primary-button">View products <ArrowRight size={15} /></a></section>
          <NewsPreview navigate={navigate} />
          <PublicFooter navigate={navigate} />
        </>}

        {page === 'product' && <>
          <section className="marketing-hero product-hero"><div className="product-hero-copy"><span>Products & services</span><h1>Solutions that make your operations work better</h1></div></section>
          <section className="modules-section marketing-container">
            <div className="center-heading"><span>Made for manufacturing and customs compliance</span><h2>Explore esikatERP modules</h2><p>Choose a module to see how it supports your day-to-day work.</p><i /></div>
            <div className="module-grid">{publicModules.map(([name,description])=><article className={`module-item ${expandedModule===name?'expanded':''}`} key={name}><button aria-expanded={expandedModule===name} onClick={()=>setExpandedModule(expandedModule===name?'':name)}><Package size={17}/><strong>{name}</strong><span>{expandedModule===name?'−':'+'}</span></button>{expandedModule===name&&<p>{description}</p>}</article>)}</div>
          </section>
          <section className="product-list-section"><div className="marketing-container"><div className="center-heading"><span>Find the right fit</span><h2>Solutions for your facility</h2><p>Compare packages and choose the one that best matches your facility and requirements.</p><i /></div>
            <div className="public-product-list">{publicProducts.map((product,index)=><article className="public-product-card" key={product.title}><div className={`product-number product-color-${index+1}`}>0{index+1}</div><div className="public-product-copy"><span>esikatERP solution</span><h3>{product.title}</h3><p>{product.description}</p><ul>{product.features.map(feature=><li key={feature}><CircleCheck size={15}/>{feature}</li>)}</ul><button className="inline-link" onClick={openRequest}>Talk to our team <ArrowRight size={15}/></button></div><div className={`product-card-art product-color-${index+1}`}><Package size={54}/><span>esikatERP</span></div></article>)}</div>
          </div></section>
          <section className="public-cta marketing-container"><div><span>Let’s talk about your operation</span><h2>Find the right solution for your facility.</h2><p>Our team can help you explore packages, modules, and implementation services.</p></div><button className="primary-button large" onClick={openRequest}>Request a demo <ArrowRight size={16}/></button></section>
          <PublicFooter navigate={navigate}/>
        </>}

        {page === 'news' && <>
          <section className="news-hero"><span>Ideas, stories, and updates</span><h1>News & insights</h1><p>Helpful perspectives for Indonesia’s manufacturing and customs community.</p></section>
          <section className="news-section marketing-container"><div className="news-section-heading"><div><span>From the esikatERP team</span><h2>Explore our latest stories</h2><p>Find practical guidance, company updates, and ideas for better operations.</p></div><label className="news-search"><Search size={16}/><input aria-label="Search articles" placeholder="Search stories..." value={search} onChange={event=>setSearch(event.target.value)}/></label></div>
            <div className="news-filters">{[['ALL','All stories'],['INSIGHT','Insights'],['COMPANY NEWS','Company news'],['GUIDE','Guides']].map(([category,label])=><button className={activeCategory===category?'active':''} key={category} onClick={()=>setActiveCategory(category)}>{label}</button>)}</div>
            <div className="news-grid">{articles.map((item,index)=><NewsCard key={item.slug} article={item} featured={index===0&&activeCategory==='ALL'} navigate={navigate}/>)}</div>
            {!articles.length&&<div className="news-empty">We couldn’t find a story matching that search. Try another word.</div>}
          </section>
          <PublicFooter navigate={navigate}/>
        </>}

        {page === 'article' && article && <>
          <article className="article-page marketing-container"><a href="/news" className="inline-link" onClick={event=>go(event,'/news')}>← Back to stories</a><div className={`article-cover ${article.theme}`}><span>{article.category}</span></div><div className="article-body"><div className="article-meta">{article.date} <i /> {article.read} <i /> PT Duta Solusi Informatika</div><h1>{article.title}</h1><p className="article-lead">{article.excerpt}</p><p>Manufacturing teams work across purchasing, inventory, production, and delivery. When each step is supported by clear records and connected workflows, people can make better decisions and spend less time reconciling disconnected information.</p><h2>Make information useful across the operation</h2><p>Reliable operational data helps teams understand where materials are, what has changed, and which actions still need attention. Linking daily activity with documented controls can also make compliance processes easier to review.</p><p>Every company has different processes and facility requirements. A thoughtful implementation starts by understanding those needs, then selecting the modules and workflows that fit.</p><button className="primary-button" onClick={openRequest}>Talk with our team <ArrowRight size={15}/></button></div></article>
          <PublicFooter navigate={navigate}/>
        </>}
        {page === 'article' && !article && <section className="article-not-found"><h1>Story not found</h1><a href="/news" onClick={event=>go(event,'/news')}>Return to News</a></section>}
      </main>
    </div>
  )
}

function NewsCard({ article, featured = false, navigate }) {
  const destination=`/news/${article.slug}`
  return <article className={`news-card ${featured?'featured':''}`}><a href={destination} className={`news-card-image ${article.theme}`} aria-label={`Read: ${article.title}`} onClick={event=>{event.preventDefault();navigate(destination)}}><span>{article.category}</span></a><div className="news-card-content"><div className="article-meta">{article.date} <i/> {article.read}</div><a href={destination} onClick={event=>{event.preventDefault();navigate(destination)}}><h3>{article.title}</h3></a><p>{article.excerpt}</p><button className="inline-link" onClick={()=>navigate(destination)}>Read article <ArrowRight size={14}/></button></div></article>
}

function NewsPreview({ navigate }) {
  return <section className="news-preview marketing-container"><div className="section-heading"><div><span>From the newsroom</span><h2>Ideas for better operations.</h2></div><button className="text-arrow" onClick={()=>navigate('/news')}>View all stories <ArrowRight size={15}/></button></div><div className="news-preview-grid">{newsArticles.slice(0,3).map(article=><NewsCard key={article.slug} article={article} navigate={navigate}/>)}</div></section>
}

function PublicFooter({ navigate }) {
  return <footer className="public-footer"><div className="marketing-container footer-inner"><Logo inverse/><p>Integrated IT Inventory and ERP for Indonesian manufacturing.</p><nav><button onClick={()=>navigate('/')}>Home</button><button onClick={()=>navigate('/product')}>Products</button><button onClick={()=>navigate('/news')}>News</button></nav><small>© 2026 PT Duta Solusi Informatika</small></div></footer>
}

function TableEmpty({ children }) {
  return <div className="empty-state"><FileText size={23} /><strong>{children}</strong><span>Data yang Anda tambahkan akan muncul di sini.</span></div>
}

function CustomerPortal({ data, onModal, onProof, onTicketStatus }) {
  const [active, setActive] = useState('Beranda')
  const companyInvoices = data.invoices.filter(item=>item.company==='PT Nusantara Tekstil')
  const nav = [[LayoutDashboard,'Beranda'],[BriefcaseBusiness,'Layanan'],[FileText,'Kontrak'],[WalletCards,'Billing'],[TrendingUp,'Proyek'],[CalendarDays,'Konsultasi'],[TicketCheck,'Support'],[Package,'Knowledge Base']]
  const openTicket = () => onModal('ticket')
  return (
    <div className="portal-layout customer">
      <aside className="portal-sidebar"><Logo /><nav>{nav.map(([Icon,label])=><button key={label} className={active===label?'active':''} onClick={()=>setActive(label)}><Icon size={18}/><span>{label}</span></button>)}</nav><div className="sidebar-account"><div className="avatar">PT</div><div><strong>PT Nusantara Tekstil</strong><span>Client Admin · Demo</span></div><ChevronDown size={15}/></div></aside>
      <main className="portal-main">
        <header className="portal-topbar"><button className="mobile-menu" aria-label="Menu"><Menu size={20}/></button><div className="breadcrumb">Customer Portal <ChevronRight size={14}/><strong>{active}</strong></div><div className="topbar-actions"><button aria-label="Cari"><Search size={18}/></button><button className="notification" aria-label="Notifikasi"><Bell size={18}/><i/></button><div className="top-avatar">ML</div></div></header>
        <div className="portal-content">
          <div className="page-heading"><div><p>PORTAL PELANGGAN · DEMO</p><h1>{active==='Beranda'?'Selamat datang kembali, ':''}{active==='Beranda'?<span>May Lin</span>:active}</h1></div>{active==='Support'&&<button className="primary-button" onClick={openTicket}><Plus size={16}/>Buat Tiket</button>}</div>
          {active==='Beranda'&&<>
            <section className="customer-kpis"><article><div className="metric-icon blue"><Package size={19}/></div><div><span>Layanan Aktif</span><strong>3 Paket</strong></div><small>Valid sampai 2027</small></article><article><div className="metric-icon amber"><WalletCards size={19}/></div><div><span>Tagihan Belum Lunas</span><strong>{formatCurrency(companyInvoices.filter(i=>i.status!=='Paid').reduce((n,i)=>n+i.amount,0))}</strong></div><small className="warning">{companyInvoices.filter(i=>i.status!=='Paid').length} invoice</small></article><article><div className="metric-icon green"><TrendingUp size={19}/></div><div><span>Progres Implementasi</span><strong>{data.projects.find(p=>p.company==='PT Nusantara Tekstil')?.progress ?? 0}%</strong></div><div className="progress"><i style={{width:`${data.projects.find(p=>p.company==='PT Nusantara Tekstil')?.progress ?? 0}%`}}/></div></article></section>
            <div className="customer-grid"><section className="panel project-panel"><div className="panel-head"><div><span>PROYEK AKTIF</span><h2>{data.projects.find(p=>p.company==='PT Nusantara Tekstil')?.title || 'Belum ada proyek'}</h2></div><button onClick={()=>setActive('Proyek')}>Lihat Detail <ArrowRight size={14}/></button></div><div className="project-status"><span className="status-pill in-progress">{data.projects.find(p=>p.company==='PT Nusantara Tekstil')?.progress ?? 0}% selesai</span><strong>Tahap implementasi berjalan</strong></div><div className="timeline">{['Discovery','Design','Development','UAT','Go Live'].map((step,i)=><div className={i<3?'done':i===3?'current':''} key={step}><b>{i<3?<CircleCheck size={15}/>:i+1}</b><span>{step}</span></div>)}</div><div className="approval-card"><div><Clock3 size={18}/><span><strong>Approval diperlukan</strong><small>Hasil UAT · Modul Warehouse</small></span></div><button onClick={()=>setActive('Proyek')}>Review</button></div></section>
              <section className="panel invoice-panel"><div className="panel-head"><div><span>BILLING</span><h2>Invoice terbaru</h2></div><button onClick={()=>setActive('Billing')}>Semua <ArrowRight size={14}/></button></div><InvoiceRows invoices={companyInvoices.slice(0,3)}/></section></div>
          </>}
          {active==='Billing'&&<section className="panel data-panel"><div className="panel-head"><div><span>PEMBAYARAN</span><h2>Invoice perusahaan</h2></div><button className="primary-button" disabled={!companyInvoices.some(i=>i.status==='Unpaid')} onClick={()=>onModal('proof')}><Upload size={15}/>Unggah bukti</button></div><InvoiceTable invoices={companyInvoices} onProof={onProof}/></section>}
          {active==='Support'&&<section className="panel data-panel"><div className="panel-head"><div><span>DUKUNGAN</span><h2>Tiket support</h2></div><span>{data.tickets.length} tiket</span></div><TicketTable tickets={data.tickets.filter(t=>t.company==='PT Nusantara Tekstil')} onStatus={onTicketStatus} customer/></section>}
          {active==='Proyek'&&<section className="panel data-panel"><div className="panel-head"><div><span>IMPLEMENTASI</span><h2>Proyek perusahaan</h2></div></div><ProjectTable projects={data.projects.filter(p=>p.company==='PT Nusantara Tekstil')}/></section>}
          {['Layanan','Kontrak','Konsultasi','Knowledge Base'].includes(active)&&<section className="panel module-summary"><div className="metric-icon blue"><Package size={20}/></div><h2>{active}</h2><p>{active==='Knowledge Base'?'Panduan penggunaan untuk modul esikatERP perusahaan Anda.':'Informasi '+active.toLowerCase()+' perusahaan tersedia di portal ini.'}</p><button className="secondary-button" onClick={()=>active==='Konsultasi'?onModal('request'):setActive(active==='Kontrak'?'Billing':'Beranda')}>{active==='Konsultasi'?'Ajukan konsultasi':'Lihat informasi'} <ArrowRight size={15}/></button></section>}
        </div>
      </main>
    </div>
  )
}

function InvoiceRows({ invoices }) {
  return <div className="invoice-list">{invoices.map(item=><article key={item.id}><div><span>{item.id}</span><strong>{formatCurrency(item.amount)}</strong></div><div><small>{item.due}</small><em className={item.status==='Paid'?'green':item.status==='Pending Verification'?'blue':'yellow'}>{item.status}</em></div></article>)}</div>
}

function InvoiceTable({ invoices, onProof }) {
  if(!invoices.length) return <TableEmpty>Belum ada invoice</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Nomor invoice</th><th>Perusahaan</th><th>Jatuh tempo</th><th>Jumlah</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{invoices.map(item=><tr key={item.id}><td><b>{item.id}</b></td><td>{item.company}</td><td>{item.due}</td><td>{formatCurrency(item.amount)}</td><td><em className={`status-badge ${item.status==='Paid'?'paid':item.status==='Pending Verification'?'review':'delayed'}`}>{item.status}</em></td><td>{item.status==='Unpaid'?<button className="table-action" onClick={()=>onProof(item.id)}>Unggah bukti</button>:item.proof?<small>{item.proof}</small>:<span>—</span>}</td></tr>)}</tbody></table></div>
}

function TicketTable({ tickets, onStatus, customer = false }) {
  if(!tickets.length) return <TableEmpty>Belum ada tiket</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>ID</th><th>Subjek</th><th>Kategori</th><th>Prioritas</th><th>Status</th>{!customer&&<th>Perusahaan</th>}</tr></thead><tbody>{tickets.map(ticket=><tr key={ticket.id}><td><b>{ticket.id}</b></td><td><strong>{ticket.subject}</strong><small className="cell-subtitle">{ticket.description}</small></td><td>{ticket.category}</td><td>{ticket.priority}</td><td>{customer?<em className="status-badge in-progress">{ticket.status}</em>:<select className="inline-select" value={ticket.status} onChange={event=>onStatus(ticket.id,event.target.value)}><option>Open</option><option>Assigned</option><option>In Progress</option><option>Waiting for Customer</option><option>Escalated</option><option>Resolved</option><option>Closed</option></select>}</td>{!customer&&<td>{ticket.company}</td>}</tr>)}</tbody></table></div>
}

function ProjectTable({ projects }) {
  if(!projects.length) return <TableEmpty>Belum ada proyek</TableEmpty>
  return <div className="responsive-table"><table><thead><tr><th>Perusahaan</th><th>Nama proyek</th><th>Progress</th><th>Deadline</th><th>Status</th></tr></thead><tbody>{projects.map(project=><tr key={project.id}><td><b>{project.company}</b></td><td>{project.title}</td><td><div className="table-progress"><i style={{width:`${project.progress}%`}}/><span>{project.progress}%</span></div></td><td>{project.due}</td><td><em className={`status-badge ${project.status==='Delayed'?'delayed':project.status==='Review'?'review':'in-progress'}`}>{project.status}</em></td></tr>)}</tbody></table></div>
}

function EmployeePortal({ data, onModal, onLeadStatus, onProposalStatus, onInvoiceStatus, onTicketStatus, onProjectProgress, onResetDemo }) {
  const [active,setActive]=useState('Dashboard')
  const [query,setQuery]=useState('')
  const nav=[[LayoutDashboard,'Dashboard'],[Users,'CRM'],[CalendarDays,'Konsultasi'],[FileText,'Proposal'],[WalletCards,'Finance'],[BriefcaseBusiness,'Proyek'],[TicketCheck,'Support'],[BarChart3,'Laporan'],[Settings,'Admin']]
  const visibleLeads=data.leads.filter(item=>`${item.name} ${item.company} ${item.email} ${item.status}`.toLowerCase().includes(query.toLowerCase()))
  const showCreate=['CRM','Proposal','Finance','Proyek','Support'].includes(active)
  const createType={CRM:'lead',Proposal:'proposal',Finance:'invoice',Proyek:'project',Support:'ticket'}[active]
  const pipelineStatuses=['New','Contacted','Qualified','Consulting','Proposal','Negotiation','Won','Lost']
  const qualifiedLeads=data.leads.filter(lead=>['Qualified','Consulting','Proposal','Negotiation','Won'].includes(lead.status)).length
  const leadQualityRate=data.leads.length?Math.round(qualifiedLeads/data.leads.length*100):0
  const activeProjects=data.projects.filter(project=>project.status!=='Completed')
  const delayedProjects=data.projects.filter(project=>project.status==='Delayed')
  const pendingApprovals=data.proposals.filter(proposal=>proposal.status==='In Approval').length
  const pendingVerifications=data.invoices.filter(invoice=>invoice.status==='Pending Verification').length
  return (
    <div className="portal-layout employee">
      <aside className="portal-sidebar employee-sidebar"><Logo inverse/><div className="sidebar-section">WORKSPACE</div><nav>{nav.map(([Icon,label])=><button key={label} className={active===label?'active':''} onClick={()=>setActive(label)}><Icon size={18}/><span>{label}</span>{label==='Support'&&<b>{data.tickets.filter(t=>!['Closed','Resolved'].includes(t.status)).length}</b>}</button>)}</nav><div className="sidebar-account dark"><div className="avatar">PA</div><div><strong>Pak Yoga</strong><span>Super Admin · Demo</span></div><ChevronDown size={15}/></div></aside>
      <main className="portal-main">
        <header className="portal-topbar employee-topbar"><label className="global-search"><Search size={17}/><input aria-label="Cari data" placeholder="Cari lead, proyek, invoice..." value={query} onChange={event=>setQuery(event.target.value)}/><kbd>Ctrl K</kbd></label><div className="topbar-actions"><button aria-label="Aktivitas"><CircleCheck size={18}/></button><button className="notification" aria-label="Notifikasi"><Bell size={18}/><i/></button><div className="top-avatar navy">PY</div></div></header>
        <div className="portal-content employee-content">
          <div className="page-heading"><div><p>{active==='Dashboard'?'DASHBOARD EKSEKUTIF':'WORKSPACE · '+active.toUpperCase()}</p><h1>{active==='Dashboard'?'Ringkasan Bisnis':active}</h1></div><div className="heading-actions"><button className="period-button">Desember 2026 <ChevronDown size={15}/></button>{showCreate&&<button className="primary-button" onClick={()=>onModal(createType)}><Plus size={15}/>Buat Baru</button>}</div></div>
          {active==='Dashboard'&&<>
            <section className="dashboard-welcome"><div className="welcome-mark"><TrendingUp size={23}/></div><div className="welcome-copy"><span>{dashboardDate} · IKHTISAR EKSEKUTIF</span><h2>Halo, Pak Yoga</h2><p>Pantau pipeline penjualan, progres proyek, dan hal yang perlu ditindaklanjuti hari ini.</p></div><div className="welcome-actions"><button className="secondary-button" onClick={()=>onModal('lead')}><Plus size={15}/>Tambah lead</button><button className="primary-button" onClick={()=>onModal('project')}><Plus size={15}/>Buat proyek</button></div></section>
            <section className="employee-kpis"><article><div><span>Total Lead</span><strong>{data.leads.length}</strong><small className="up">Dalam pipeline</small></div><BarChart3 size={21}/></article><article><div><span>Lead Berkualitas</span><strong>{qualifiedLeads}</strong><small className="up">{leadQualityRate}% dari {data.leads.length} lead</small></div><TrendingUp size={21}/></article><article><div><span>Proyek Aktif</span><strong>{activeProjects.length}</strong><small className="danger">{delayedProjects.length} proyek terlambat</small></div><BriefcaseBusiness size={21}/></article><article><div><span>Outstanding</span><strong>{formatCurrency(data.invoices.filter(i=>i.status!=='Paid').reduce((n,i)=>n+i.amount,0))}</strong><small className="up">Dari invoice belum lunas</small></div><WalletCards size={21}/></article></section>
            <div className="employee-grid"><section className="panel pipeline-panel"><div className="panel-head"><div><span>SALES PIPELINE</span><h2>Lead berdasarkan status</h2></div><button onClick={()=>setActive('CRM')}>Kelola CRM <ArrowRight size={14}/></button></div><div className="pipeline-counts">{pipelineStatuses.map(status=>{const count=data.leads.filter(lead=>lead.status===status).length;return <div key={status}><div className="pipeline-stage-heading"><span>{status}</span><strong>{count}</strong></div><div className="pipeline-stage-track"><i style={{width:`${data.leads.length?count/data.leads.length*100:0}%`}}/></div></div>})}</div></section>
              <section className="panel action-panel"><div className="panel-head"><div><span>PERLU PERHATIAN</span><h2>Tugas yang perlu ditinjau</h2></div><b>{pendingApprovals+pendingVerifications+delayedProjects.length}</b></div><div className="action-list"><article><div className="action-icon"><FileText size={17}/></div><div><strong>Proposal menunggu approval</strong><span>{pendingApprovals} perlu tindakan</span></div><button onClick={()=>setActive('Proposal')}>Buka</button></article><article><div className="action-icon amber"><WalletCards size={17}/></div><div><strong>Pembayaran perlu verifikasi</strong><span>{pendingVerifications} bukti transfer</span></div><button onClick={()=>setActive('Finance')}>Buka</button></article><article><div className="action-icon red"><BriefcaseBusiness size={17}/></div><div><strong>Proyek perlu perhatian</strong><span>{delayedProjects.length} proyek terlambat</span></div><button onClick={()=>setActive('Proyek')}>Buka</button></article></div></section></div>
            <section className="panel data-panel"><div className="panel-head"><div><span>PROJECT DELIVERY</span><h2>Proyek aktif</h2></div><button onClick={()=>setActive('Proyek')}>Kelola proyek <ArrowRight size={14}/></button></div><ProjectTable projects={data.projects.slice(0,3)}/></section>
          </>}
          {active==='CRM'&&<section className="panel data-panel"><div className="panel-head"><div><span>PIPELINE PENJUALAN</span><h2>{data.leads.length} lead · perubahan tersimpan otomatis</h2></div></div>{visibleLeads.length?<div className="responsive-table"><table><thead><tr><th>Nama / perusahaan</th><th>Email</th><th>Sumber</th><th>Paket</th><th>Status pipeline</th></tr></thead><tbody>{visibleLeads.map(lead=><tr key={lead.id}><td><b>{lead.name}</b><small className="cell-subtitle">{lead.company}</small></td><td>{lead.email}</td><td>{lead.source}</td><td>{lead.product}</td><td><select className="inline-select" value={lead.status} onChange={event=>onLeadStatus(lead.id,event.target.value)}>{['New','Contacted','Qualified','Consulting','Proposal','Negotiation','Won','Lost'].map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div>:<TableEmpty>Tidak ada lead yang cocok</TableEmpty>}</section>}
          {active==='Proposal'&&<section className="panel data-panel"><div className="panel-head"><div><span>PROPOSAL & APPROVAL</span><h2>Daftar proposal</h2></div></div><div className="responsive-table"><table><thead><tr><th>ID</th><th>Perusahaan</th><th>Lingkup</th><th>Nilai</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{data.proposals.map(p=><tr key={p.id}><td><b>{p.id}</b></td><td>{p.company}</td><td>{p.title}</td><td>{formatCurrency(p.amount)}</td><td><em className={`status-badge ${p.status==='Approved'?'paid':'review'}`}>{p.status}</em></td><td>{p.status==='In Approval'?<div className="row-actions"><button className="table-action" onClick={()=>onProposalStatus(p.id,'Approved')}>Setujui</button><button className="table-action danger-action" onClick={()=>onProposalStatus(p.id,'Rejected')}>Tolak</button></div>:<span>—</span>}</td></tr>)}</tbody></table></div></section>}
          {active==='Finance'&&<section className="panel data-panel"><div className="panel-head"><div><span>FINANCE</span><h2>Invoice & verifikasi pembayaran</h2></div></div><div className="responsive-table"><table><thead><tr><th>Invoice</th><th>Perusahaan</th><th>Jumlah</th><th>Status</th><th>Bukti bayar</th><th>Tindakan</th></tr></thead><tbody>{data.invoices.map(i=><tr key={i.id}><td><b>{i.id}</b></td><td>{i.company}</td><td>{formatCurrency(i.amount)}</td><td><em className={`status-badge ${i.status==='Paid'?'paid':i.status==='Pending Verification'?'review':'delayed'}`}>{i.status}</em></td><td>{i.proof||'—'}</td><td>{i.status==='Pending Verification'?<div className="row-actions"><button className="table-action" onClick={()=>onInvoiceStatus(i.id,'Paid')}>Verifikasi</button><button className="table-action danger-action" onClick={()=>onInvoiceStatus(i.id,'Unpaid')}>Tolak</button></div>:<span>—</span>}</td></tr>)}</tbody></table></div></section>}
          {active==='Support'&&<section className="panel data-panel"><div className="panel-head"><div><span>SUPPORT & SLA</span><h2>{data.tickets.length} tiket tercatat</h2></div></div><TicketTable tickets={data.tickets} onStatus={onTicketStatus}/></section>}
          {active==='Proyek'&&<section className="panel data-panel"><div className="panel-head"><div><span>DELIVERY</span><h2>Proyek implementasi</h2></div></div><div className="responsive-table"><table><thead><tr><th>Perusahaan</th><th>Proyek</th><th>Progress</th><th>PM</th><th>Deadline</th><th>Tindakan</th></tr></thead><tbody>{data.projects.map(p=><tr key={p.id}><td><b>{p.company}</b></td><td>{p.title}</td><td><div className="table-progress"><i style={{width:`${p.progress}%`}}/><span>{p.progress}%</span></div></td><td><span className="mini-avatar">{p.manager}</span></td><td>{p.due}</td><td><button className="table-action" onClick={()=>onProjectProgress(p.id)}>+5% progres</button></td></tr>)}</tbody></table></div></section>}
          {active==='Konsultasi'&&<section className="panel module-summary"><div className="metric-icon blue"><CalendarDays size={20}/></div><h2>Jadwal konsultasi</h2><p>Jadwalkan diskusi kebutuhan produk dan konsultasi implementasi.</p><button className="primary-button" onClick={()=>onModal('request')}>Buat jadwal <ArrowRight size={15}/></button></section>}
          {['Laporan','Admin'].includes(active)&&<section className="panel module-summary"><div className="metric-icon blue">{active==='Admin'?<Settings size={20}/>:<BarChart3 size={20}/>}</div><h2>{active}</h2><p>{active==='Admin'?'Konfigurasi dan pengelolaan akses tersedia setelah backend dan akun pengguna disiapkan.':'Ringkasan laporan demo mengikuti data yang tersimpan di browser ini.'}</p>{active==='Admin'&&<button className="secondary-button" onClick={onResetDemo}>Reset data demo</button>}</section>}
        </div>
      </main>
    </div>
  )
}

function App() {
  const [data,setData]=useState(readData)
  const [surface,setSurface]=useState('Public')
  const [publicPath,setPublicPath]=useState(()=>window.location.pathname.replace(/\/$/,'')||'/')
  const [modal,setModal]=useState(null)
  const [selectedInvoiceId,setSelectedInvoiceId]=useState('')
  const [toast,setToast]=useState('')
  useEffect(()=>{localStorage.setItem(STORAGE_KEY,JSON.stringify(data))},[data])
  useEffect(()=>{
    const syncPath=()=>setPublicPath(window.location.pathname.replace(/\/$/,'')||'/')
    window.addEventListener('popstate',syncPath)
    return()=>window.removeEventListener('popstate',syncPath)
  },[])
  useEffect(()=>{if(!toast)return undefined;const timer=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(timer)},[toast])
  const navigatePublic=destination=>{
    if(window.location.pathname!==destination)window.history.pushState({},'',destination)
    setPublicPath(destination)
    setSurface('Public')
    window.scrollTo({top:0,behavior:'smooth'})
  }
  const notify=message=>setToast(message)
  const update=(collection,id,changes)=>setData(current=>({...current,[collection]:current[collection].map(item=>item.id===id?{...item,...changes}:item)}))
  const saveForm=form=>{
    if(modal==='proof'){
      const invoiceId=form.invoiceId
      const file=form.proof
      if(!file||typeof file==='string'){notify('Pilih file bukti pembayaran terlebih dahulu.');return}
      if(file.size>5*1024*1024){notify('Ukuran file maksimal 5 MB.');return}
      const allowed=['application/pdf','image/png','image/jpeg']
      if(!allowed.includes(file.type)){notify('Gunakan file PDF, PNG, atau JPG.');return}
      update('invoices',invoiceId,{status:'Pending Verification',proof:file.name})
      setModal(null);notify(`Bukti ${file.name} dikirim untuk verifikasi.`);return
    }
    if(modal==='request'||modal==='lead'){
      const lead={...form,id:createId('LD'),source:modal==='request'?'Website':form.source,status:'New',createdAt:new Date().toISOString()}
      setData(current=>({...current,leads:[lead,...current.leads]}))
      setModal(null);notify(modal==='request'?'Permintaan terkirim. Tim sales akan menghubungi Anda.':'Lead baru berhasil disimpan.');return
    }
    if(modal==='ticket'){
      const ticket={...form,id:createId('TKT'),company:form.company||'PT Nusantara Tekstil',status:'Open',createdAt:new Date().toISOString()}
      setData(current=>({...current,tickets:[ticket,...current.tickets]}))
      setModal(null);notify('Tiket support berhasil dibuat.');return
    }
    if(modal==='proposal'){
      const proposal={...form,id:createId('PR'),amount:Number(form.amount),status:'In Approval'}
      setData(current=>({...current,proposals:[proposal,...current.proposals]}))
      setModal(null);notify('Proposal disimpan dan menunggu approval.');return
    }
    if(modal==='invoice'){
      const invoice={...form,id:createId('INV'),amount:Number(form.amount),status:'Unpaid',proof:''}
      setData(current=>({...current,invoices:[invoice,...current.invoices]}))
      setModal(null);notify('Invoice berhasil dibuat.');return
    }
    if(modal==='project'){
      const project={...form,id:createId('PRJ'),progress:0,status:'In Progress',manager:'PY'}
      setData(current=>({...current,projects:[project,...current.projects]}))
      setModal(null);notify('Proyek baru berhasil dibuat.');return
    }
    notify('Jenis formulir tidak dikenali.')
  }
  const openProof=invoiceId=>{setSelectedInvoiceId(invoiceId||'');setModal('proof')}
  const changeInvoiceStatus=(id,status)=>{update('invoices',id,{status});notify(status==='Paid'?'Pembayaran diverifikasi dan invoice ditandai lunas.':'Bukti pembayaran ditolak; invoice dikembalikan ke Unpaid.')}
  const changeTicketStatus=(id,status)=>{update('tickets',id,{status});notify(`Status tiket ${id} diperbarui menjadi ${status}.`)}
  const changeLeadStatus=(id,status)=>{update('leads',id,{status});notify(`Status lead diperbarui menjadi ${status}.`)}
  const changeProposalStatus=(id,status)=>{update('proposals',id,{status});notify(`Proposal ${status==='Approved'?'disetujui':'ditolak'}.`)}
  const changeProjectProgress=id=>setData(current=>({...current,projects:current.projects.map(p=>p.id===id?{...p,progress:Math.min(100,p.progress+5),status:p.progress+5>=100?'Completed':p.status}:p)}))
  const resetDemo=()=>{if(window.confirm('Kembalikan semua data demo ke kondisi awal?')){setData(seedData);notify('Data demo berhasil direset.')}}
  const requestLogin=role=>{setSurface(role);notify(`${role==='Customer'?'Portal pelanggan':'Portal karyawan'} demo dibuka. Autentikasi belum terhubung.`)}
  return (
    <>
      {surface!=='Public'&&<div className="surface-switcher" role="navigation" aria-label="Pilih permukaan prototipe">{['Public','Customer','Employee','Executive'].map(item=><button key={item} className={surface===item?'active':''} onClick={()=>setSurface(item)}>{item}</button>)}</div>}
      {surface==='Public'&&<PublicWebsite path={publicPath} navigate={navigatePublic} openRequest={()=>setModal('request')} openLogin={requestLogin}/>}
      {surface==='Customer'&&<CustomerPortal data={data} onModal={setModal} onProof={openProof} onTicketStatus={changeTicketStatus}/>}
      {(surface==='Employee'||surface==='Executive')&&<EmployeePortal data={data} onModal={setModal} onLeadStatus={changeLeadStatus} onProposalStatus={changeProposalStatus} onInvoiceStatus={changeInvoiceStatus} onTicketStatus={changeTicketStatus} onProjectProgress={changeProjectProgress} onResetDemo={resetDemo}/>}
      {modal&&<Modal type={modal} onClose={()=>setModal(null)} onSubmit={saveForm} invoices={surface==='Customer'?data.invoices.filter(item=>item.company==='PT Nusantara Tekstil'):data.invoices} selectedInvoiceId={selectedInvoiceId} customerMode={surface==='Customer'}/>}
      {toast&&<div className="toast-message" role="status"><CircleCheck size={17}/>{toast}<button onClick={()=>setToast('')} aria-label="Tutup notifikasi"><X size={15}/></button></div>}
    </>
  )
}

export default App
