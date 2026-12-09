import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, CircleCheck, ClipboardCheck, Factory, FileCheck2, Globe2, Menu, Package, Search, ShieldCheck, Boxes, Workflow, X } from 'lucide-react'
import { useAuth } from './hooks/useAuth'
import { dashboardPath, getPortalRoute } from './utils/portalRoutes'
import './index.css'
import './animations.css'

const PortalWorkspace = lazy(() => import('./components/PortalWorkspace'))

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

const revealTargets = '.home-intro > *, .center-heading, .pillar-grid article, .home-feature-card, .process-step, .home-products > *, .module-item, .public-product-card, .public-cta, .news-section-heading, .news-filters, .news-card, .news-preview .section-heading, .article-cover, .article-body > *'
const seenForReveal = new WeakSet()
let revealObserver = null
const publicLanguages = [
  { code: 'EN', label: 'English' },
  { code: 'ID', label: 'Bahasa Indonesia' },
  { code: 'CN', label: '中文' },
]

function readSavedLanguage() {
  try {
    const saved = window.localStorage.getItem('public-site-language')
    return publicLanguages.some(language => language.code === saved) ? saved : 'EN'
  } catch (error) {
    console.error('Could not read the saved public-site language:', error)
    return 'EN'
  }
}

function LanguageSwitcher({ language, onChange }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const currentLanguage = publicLanguages.find(item => item.code === language) || publicLanguages[0]

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = event => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    menuRef.current?.querySelector(`[data-language="${language}"]`)?.focus()
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [language, open])

  const handleMenuKeyDown = event => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const options = [...menuRef.current.querySelectorAll('[role="menuitemradio"]')]
    const activeIndex = options.indexOf(document.activeElement)
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? options.length - 1
        : (activeIndex + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length
    options[nextIndex]?.focus()
  }

  const chooseLanguage = code => {
    onChange(code)
    setOpen(false)
    triggerRef.current?.focus()
  }

  return <div className={`language-switcher ${open ? 'open' : ''}`} ref={rootRef}>
    <button
      ref={triggerRef}
      className="language"
      type="button"
      aria-label={`Language: ${currentLanguage.label}`}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={() => setOpen(value => !value)}
    >
      <Globe2 size={16} aria-hidden="true" /><span>{language}</span><ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div className="language-dropdown" role="menu" aria-label="Choose language" ref={menuRef} onKeyDown={handleMenuKeyDown}>
      {publicLanguages.map(item => <button
        key={item.code}
        type="button"
        role="menuitemradio"
        aria-checked={language === item.code}
        data-language={item.code}
        onClick={() => chooseLanguage(item.code)}
      >
        <span>{item.label}</span>{language === item.code && <Check size={16} aria-hidden="true" />}
      </button>)}
    </div>}
  </div>
}

function Logo({ inverse = false }) {
  return <div className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="esikatERP by DSI"><div className="brand-mark"><span /></div><div><strong>esikat<span>ERP</span></strong><small>by DSI</small></div></div>
}

function getRevealObserver() {
  if (revealObserver) return revealObserver
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return
      const element = entry.target
      revealObserver.unobserve(element)
      element.dataset.reveal = 'show'
      setTimeout(() => {
        delete element.dataset.reveal
        element.style.removeProperty('--reveal-delay')
      }, 1500)
    })
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
  return revealObserver
}

function useScrollReveal(routeKey) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const observer = getRevealObserver()
    document.querySelectorAll(revealTargets).forEach(element => {
      if (seenForReveal.has(element)) return
      seenForReveal.add(element)
      const index = [...element.parentElement.children].filter(child => child.matches(revealTargets)).indexOf(element)
      element.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 90}ms`)
      element.dataset.reveal = 'hide'
      observer.observe(element)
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

function PublicWebsite({ path, navigate, openRequest }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [language, setLanguage] = useState(readSavedLanguage)
  const [expandedModule, setExpandedModule] = useState('')
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [search, setSearch] = useState('')
  const headerRef = useRef(null)
  const scrolled = useNavScroll()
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
  const changeLanguage = code => {
    setLanguage(code)
    try {
      window.localStorage.setItem('public-site-language', code)
    } catch (error) {
      console.error('Could not save the public-site language:', error)
    }
  }
  const requestDemo = () => {
    setMenuOpen(false)
    openRequest()
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnOutsideClick = event => {
      if (!headerRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const closeOnEscape = event => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.documentElement.style.overflow = ''
      document.body.style.overflow = ''
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  const articles = newsArticles.filter(item => (activeCategory === 'ALL' || item.category === activeCategory) && `${item.title} ${item.excerpt}`.toLowerCase().includes(search.toLowerCase()))
  useScrollReveal(`${page}|${activeCategory}|${search}`)

  return (
    <div className="public-page marketing-site">
      <header ref={headerRef} className={`public-nav marketing-nav ${page === 'home' ? 'home-nav' : ''} ${scrolled ? 'is-scrolled' : ''}`}>
        <a href="/" className="brand-link" onClick={event => go(event, '/')}><Logo /></a>
        <button className="menu-button" type="button" onClick={() => setMenuOpen(value => !value)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="public-navigation">{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
        <nav id="public-navigation" aria-label="Main navigation" className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <a className={page === 'home' ? 'selected' : ''} href="/" onClick={event => go(event, '/')}>Home</a>
          <a className={page === 'product' ? 'selected' : ''} href="/product" onClick={event => go(event, '/product')}>Products</a>
          <a className={page === 'news' || page === 'article' ? 'selected' : ''} href="/news" onClick={event => go(event, '/news')}>News</a>
          <div className="mobile-nav-actions">
            <button className="text-button" type="button" onClick={() => { setMenuOpen(false); navigate('/login') }}>Sign in <ArrowRight size={14} /></button>
            <button className="primary-button" type="button" onClick={requestDemo}>Request a demo <ArrowRight size={15} /></button>
            <LanguageSwitcher language={language} onChange={changeLanguage} />
          </div>
        </nav>
        <div className="nav-actions">
          <button className="text-button" type="button" onClick={() => navigate('/login')}>Sign in <ArrowRight size={13} /></button>
          <button className="primary-button" type="button" onClick={openRequest}>Request a demo <ArrowRight size={15} /></button>
          <LanguageSwitcher language={language} onChange={changeLanguage} />
        </div>
      </header>
      <main>
        {page === 'home' && <>
          <section className="marketing-hero home-hero">
            <div className="hero-orbs" aria-hidden="true"><i /><i /><i /></div>
            <div className="marketing-hero-copy"><span className="marketing-kicker">IT inventory & ERP for Indonesian manufacturers</span><h1>{copy.heroTitle}</h1><p>{copy.heroDescription}</p><div className="marketing-hero-actions"><button className="primary-button large" onClick={openRequest}>{copy.request} <ArrowRight size={17} /></button><a href="/product" onClick={event => go(event, '/product')} className="hero-outline-button">Explore products <ArrowRight size={16} /></a></div></div>
            <div className="hero-trust"><span>Operational solution</span><i /><span>Customs compliance</span><i /><span>Audit readiness</span></div><a className="hero-scroll" href="#intro">Scroll to discover <span>↓</span></a>
          </section>
          <section className="home-intro marketing-container" id="intro">
            <div className="home-dashboard-visual" aria-label="Illustrative HTML preview of the esikatERP dashboard">
              <div className="home-dashboard-top"><span className="home-dashboard-mark"><Package size={16} /></span><div><strong>esikatERP</strong><small>Operational workspace</small></div><span className="home-dashboard-menu">•••</span></div>
              <div className="home-dashboard-body">
                <aside aria-hidden="true"><i className="active"><Boxes size={15} /></i><i><Workflow size={15} /></i><i><FileCheck2 size={15} /></i></aside>
                <div className="home-dashboard-content"><span className="home-dashboard-eyebrow">CONNECTED OPERATIONS</span><h3>One view for your workflow</h3><div className="home-dashboard-metrics"><article><Package size={16} /><span>Operational features</span><strong>14 integrated</strong></article><article><FileCheck2 size={16} /><span>Customs reports</span><strong>7 reports</strong></article></div><div className="home-dashboard-flow"><span>Inventory</span><i /><span>Production</span><i /><span>Compliance</span></div></div>
              </div>
              <div className="home-dashboard-foot"><span><i /> ERP and IT inventory for manufacturers</span><span>KABER · SEZ · GB</span></div>
            </div>
            <div className="home-intro-copy"><span className="intro-label">Designed around your operation</span><h2>Manufacturing clarity,<br />from inventory to compliance.</h2><p>Connect operational processes and customs workflows in one integrated system designed for Indonesian manufacturers.</p><a href="/product" onClick={event => go(event, '/product')} className="inline-link">Discover esikatERP <ArrowRight size={15} /></a></div>
          </section>
          <section className="home-features">
            <div className="marketing-container"><div className="center-heading"><span>One connected platform</span><h2>Clarity across the work that matters.</h2><p>Explore capabilities already included across esikatERP modules and facility solutions.</p><i /></div>
              <div className="home-feature-grid">
                <article className="home-feature-card"><span><Boxes size={21} /></span><h3>Connected operations</h3><p>Link planning, inventory, production, shipping, and accounting workflows.</p></article>
                <article className="home-feature-card"><span><Factory size={21} /></span><h3>Manufacturing workflows</h3><p>Coordinate PPIC, warehouse, production, factory, and machinery processes.</p></article>
                <article className="home-feature-card"><span><ClipboardCheck size={21} /></span><h3>IT inventory control</h3><p>Keep product, supplier, customer, unit, and location master data centralized.</p></article>
                <article className="home-feature-card"><span><FileCheck2 size={21} /></span><h3>Customs documentation</h3><p>Prepare customs documents and reports with goods-movement traceability.</p></article>
                <article className="home-feature-card"><span><Workflow size={21} /></span><h3>CEISA 4.0 and INSW</h3><p>Connect customs workflows through available host-to-host integration options.</p></article>
                <article className="home-feature-card"><span><ShieldCheck size={21} /></span><h3>Audit readiness</h3><p>Support clear approvals, consistent records, and accessible process histories.</p></article>
              </div>
            </div>
          </section>
          <section className="home-process">
            <div className="marketing-container"><div className="center-heading"><span>Implementation journey</span><h2>From discovery to go live.</h2><p>A clear sequence based on the implementation phases used in the project workspace.</p><i /></div>
              <div className="home-process-grid">{[['Discovery','Understand the operation and facility needs.'],['Design','Plan workflows, data, and solution fit.'],['Development','Configure and build the agreed solution.'],['UAT','Validate workflows with the customer.'],['Go Live','Launch the implementation into operation.']].map(([title, detail], index) => <article className="process-step" key={title}><span className="process-step-number">0{index + 1}</span><div><h3>{title}</h3><p>{detail}</p></div></article>)}</div>
            </div>
          </section>
          <section className="home-compliance">
            <div className="marketing-container"><div><span>Built for connected compliance</span><h2>Operations and customs workflows, working together.</h2></div><div className="compliance-pills"><span><FileCheck2 size={17} />CEISA 4.0</span><span><Workflow size={17} />INSW integration</span><span><ShieldCheck size={17} />Audit readiness</span><span><Factory size={17} />Bonded zone · KABER</span></div></div>
          </section>
          <section className="home-pillars"><div className="marketing-container"><div className="center-heading"><span>Why esikatERP</span><h2>Confidence across every operation.</h2></div><div className="pillar-grid"><article><b>01</b><h3>Operational solution</h3><p>Bring planning, warehouse, production, shipping, and accounting into a connected workflow.</p></article><article><b>02</b><h3>Customs compliance</h3><p>Support bonded-zone, bonded-warehouse, and SEZ processes with integrated documents and reports.</p></article><article><b>03</b><h3>Audit readiness</h3><p>Improve traceability with consistent records, controlled approvals, and accessible histories.</p></article></div></div></section>
          <section className="home-products marketing-container"><div><span>One connected platform</span><h2>Explore the esikatERP product suite.</h2><p>From specialized facility packages to connections with your existing systems.</p></div><a href="/product" onClick={event => go(event, '/product')} className="primary-button">View products <ArrowRight size={15} /></a></section>
          <section className="home-closing-cta"><div className="marketing-container"><div><span>Start with your requirements</span><h2>Let’s find the right solution for your operation.</h2><p>Talk through your facility, workflows, and implementation needs with our team.</p></div><div><button className="primary-button large" onClick={openRequest}>Book a Consultation <ArrowRight size={16} /></button><button className="secondary-button" onClick={openRequest}>Request a demo <ArrowRight size={15} /></button></div></div></section>
          <NewsPreview navigate={navigate} /><PublicFooter navigate={navigate} />
        </>}
        {page === 'product' && <>
          <section className="marketing-hero product-hero"><div className="product-hero-copy"><span>Products & services</span><h1>Solutions that make your operations work better</h1></div></section>
          <section className="modules-section marketing-container"><div className="center-heading"><span>Made for manufacturing and customs compliance</span><h2>Explore esikatERP modules</h2><p>Choose a module to see how it supports your day-to-day work.</p><i /></div><div className="module-grid">{publicModules.map(([name, description]) => <article className={`module-item ${expandedModule === name ? 'expanded' : ''}`} key={name}><button aria-expanded={expandedModule === name} onClick={() => setExpandedModule(expandedModule === name ? '' : name)}><Package size={17} /><strong>{name}</strong><span>{expandedModule === name ? '−' : '+'}</span></button>{expandedModule === name && <p>{description}</p>}</article>)}</div></section>
          <section className="product-list-section"><div className="marketing-container"><div className="center-heading"><span>Find the right fit</span><h2>Solutions for your facility</h2><p>Compare packages and choose the one that best matches your facility and requirements.</p><i /></div><div className="public-product-list">{publicProducts.map((product, index) => <article className="public-product-card" key={product.title}><div className={`product-number product-color-${index + 1}`}>0{index + 1}</div><div className="public-product-copy"><span>esikatERP solution</span><h3>{product.title}</h3><p>{product.description}</p><ul>{product.features.map(feature => <li key={feature}><CircleCheck size={15} />{feature}</li>)}</ul><button className="inline-link" onClick={openRequest}>Talk to our team <ArrowRight size={15} /></button></div><div className={`product-card-art product-color-${index + 1}`}><Package size={54} /><span>esikatERP</span></div></article>)}</div></div></section>
          <section className="public-cta marketing-container"><div><span>Let’s talk about your operation</span><h2>Find the right solution for your facility.</h2><p>Our team can help you explore packages, modules, and implementation services.</p></div><button className="primary-button large" onClick={openRequest}>Request a demo <ArrowRight size={16} /></button></section>
          <PublicFooter navigate={navigate} />
        </>}
        {page === 'news' && <>
          <section className="news-hero"><span>Ideas, stories, and updates</span><h1>News & insights</h1><p>Helpful perspectives for Indonesia’s manufacturing and customs community.</p></section>
          <section className="news-section marketing-container"><div className="news-section-heading"><div><span>From the esikatERP team</span><h2>Explore our latest stories</h2><p>Find practical guidance, company updates, and ideas for better operations.</p></div><label className="news-search"><Search size={16} /><input aria-label="Search articles" placeholder="Search stories..." value={search} onChange={event => setSearch(event.target.value)} /></label></div>
            <div className="news-filters">{[['ALL', 'All stories'], ['INSIGHT', 'Insights'], ['COMPANY NEWS', 'Company news'], ['GUIDE', 'Guides']].map(([category, label]) => <button className={activeCategory === category ? 'active' : ''} key={category} onClick={() => setActiveCategory(category)}>{label}</button>)}</div>
            <div className="news-grid">{articles.map((item, index) => <NewsCard key={item.slug} article={item} featured={index === 0 && activeCategory === 'ALL'} navigate={navigate} />)}</div>
            {!articles.length && <div className="news-empty">We couldn’t find a story matching that search. Try another word.</div>}
          </section><PublicFooter navigate={navigate} />
        </>}
        {page === 'article' && article && <>
          <article className="article-page marketing-container"><a href="/news" className="inline-link" onClick={event => go(event, '/news')}>← Back to stories</a><div className={`article-cover ${article.theme}`}><span>{article.category}</span></div><div className="article-body"><div className="article-meta">{article.date} <i /> {article.read} <i /> PT Duta Solusi Informatika</div><h1>{article.title}</h1><p className="article-lead">{article.excerpt}</p><p>Manufacturing teams work across purchasing, inventory, production, and delivery. When each step is supported by clear records and connected workflows, people can make better decisions and spend less time reconciling disconnected information.</p><h2>Make information useful across the operation</h2><p>Reliable operational data helps teams understand where materials are, what has changed, and which actions still need attention. Linking daily activity with documented controls can also make compliance processes easier to review.</p><p>Every company has different processes and facility requirements. A thoughtful implementation starts by understanding those needs, then selecting the modules and workflows that fit.</p><button className="primary-button" onClick={openRequest}>Talk with our team <ArrowRight size={15} /></button></div></article><PublicFooter navigate={navigate} />
        </>}
        {page === 'article' && !article && <section className="article-not-found"><h1>Story not found</h1><a href="/news" onClick={event => go(event, '/news')}>Return to News</a></section>}
      </main>
    </div>
  )
}

function NewsCard({ article, featured = false, navigate }) {
  const destination = `/news/${article.slug}`
  return <article className={`news-card ${featured ? 'featured' : ''}`}><a href={destination} className={`news-card-image ${article.theme}`} aria-label={`Read: ${article.title}`} onClick={event => { event.preventDefault(); navigate(destination) }}><span>{article.category}</span></a><div className="news-card-content"><div className="article-meta">{article.date} <i /> {article.read}</div><a href={destination} onClick={event => { event.preventDefault(); navigate(destination) }}><h3>{article.title}</h3></a><p>{article.excerpt}</p><button className="inline-link" onClick={() => navigate(destination)}>Read article <ArrowRight size={14} /></button></div></article>
}

function NewsPreview({ navigate }) {
  return <section className="news-preview marketing-container"><div className="section-heading"><div><span>From the newsroom</span><h2>Ideas for better operations.</h2></div><button className="text-arrow" onClick={() => navigate('/news')}>View all stories <ArrowRight size={15} /></button></div><div className="news-preview-grid">{newsArticles.slice(0, 3).map(article => <NewsCard key={article.slug} article={article} navigate={navigate} />)}</div></section>
}

function PublicFooter({ navigate }) {
  return <footer className="public-footer"><div className="marketing-container footer-inner"><Logo inverse /><p>Integrated IT Inventory and ERP for Indonesian manufacturing.</p><nav><button onClick={() => navigate('/')}>Home</button><button onClick={() => navigate('/product')}>Products</button><button onClick={() => navigate('/news')}>News</button></nav><small>© 2026 PT Duta Solusi Informatika</small></div></footer>
}

function normalizePath(path) {
  return path.replace(/\/+$/, '') || '/'
}

const roleLabels = {
  customer: 'Customer',
  sales: 'Sales',
  consultant: 'Consultant',
  project_manager: 'Project Manager',
  finance: 'Finance',
  technical_support: 'Technical Support',
  hr: 'HR',
  executive: 'Executive',
  admin: 'Admin',
  super_admin: 'Super Admin',
}

function AuthFormFrame({ title, children, navigate }) {
  return <main className="auth-page"><a className="auth-brand" href="/" onClick={event => { event.preventDefault(); navigate('/') }}><Logo /></a><section className="app-modal auth-card"><header><div><span>ESIKATERP · DSI</span><h1>{title}</h1></div></header>{children}</section><p className="auth-footnote">Akses hanya untuk akun yang disiapkan administrator DSI.</p></main>
}

function LoginPage({ navigate }) {
  const { user, profile, loading, authError, isConfigured, signIn, requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!loading && user && profile) navigate(dashboardPath(profile.role), { replace: true })
  }, [loading, user, profile, navigate])

  const submit = async event => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await signIn(email.trim(), password)
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = async () => {
    if (!email.trim()) {
      setError('Masukkan email akun Anda terlebih dahulu.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await requestPasswordReset(email.trim())
      setNotice('Jika akun tersedia, tautan reset kata sandi akan dikirim ke email tersebut.')
    } catch (resetError) {
      setError(resetError.message)
    } finally {
      setBusy(false)
    }
  }

  return <AuthFormFrame title="Masuk ke akun" navigate={navigate}>
    {!isConfigured && <p className="auth-message error" role="alert">Supabase belum siap. Atur URL dan anon key (JWT legacy atau sb_publishable_) di file .env, lalu jalankan ulang aplikasi.</p>}
    {(error || authError) && <p className="auth-message error" role="alert">{error || authError}</p>}
    {notice && <p className="auth-message success" role="status">{notice}</p>}
    <form onSubmit={submit}>
      <label>Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label>Kata sandi<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
      <footer><button className="primary-button" type="submit" disabled={!isConfigured || busy || loading}>{busy ? 'Memproses...' : 'Masuk'}</button></footer>
    </form>
    <div className="auth-links"><button type="button" onClick={resetPassword} disabled={!isConfigured || busy || loading}>Lupa kata sandi?</button><button type="button" onClick={() => navigate('/')}>Kembali ke website</button></div>
  </AuthFormFrame>
}

function ResetPasswordPage({ navigate }) {
  const { user, profile, loading, isConfigured, requestPasswordReset, updatePassword } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const recoverySession = Boolean(user)

  useEffect(() => {
    if (recoverySession && !loading && profile && notice.startsWith('Kata sandi berhasil')) {
      navigate(dashboardPath(profile.role), { replace: true })
    }
  }, [recoverySession, loading, profile, notice, navigate])

  const submit = async event => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (recoverySession) {
        if (password.length < 8) throw new Error('Kata sandi minimal 8 karakter.')
        if (password !== confirmation) throw new Error('Konfirmasi kata sandi tidak cocok.')
        await updatePassword(password)
        setNotice('Kata sandi berhasil diperbarui. Mengalihkan ke portal...')
      } else {
        await requestPasswordReset(email.trim())
        setNotice('Jika akun tersedia, tautan reset kata sandi akan dikirim ke email tersebut.')
      }
    } catch (resetError) {
      setError(resetError.message)
    } finally {
      setBusy(false)
    }
  }

  return <AuthFormFrame title={recoverySession ? 'Buat kata sandi baru' : 'Reset kata sandi'} navigate={navigate}>
    {!isConfigured && <p className="auth-message error" role="alert">Supabase belum siap. Atur URL dan anon key (JWT legacy atau sb_publishable_) di file .env, lalu jalankan ulang aplikasi.</p>}
    {error && <p className="auth-message error" role="alert">{error}</p>}
    {notice && <p className="auth-message success" role="status">{notice}</p>}
    {!loading && recoverySession && !profile && <p className="auth-message error" role="alert">Profil akun tidak dapat dimuat. Hubungi administrator DSI.</p>}
    <form onSubmit={submit}>
      {recoverySession
        ? <><label>Kata sandi baru<input type="password" autoComplete="new-password" minLength="8" required value={password} onChange={event => setPassword(event.target.value)} /></label><label>Ulangi kata sandi<input type="password" autoComplete="new-password" minLength="8" required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label></>
        : <label>Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>}
      <footer><button className="primary-button" type="submit" disabled={!isConfigured || busy || loading || (recoverySession && !profile)}>{busy ? 'Memproses...' : recoverySession ? 'Simpan kata sandi' : 'Kirim tautan reset'}</button></footer>
    </form>
    <div className="auth-links"><button type="button" onClick={() => navigate('/login')}>Kembali ke login</button></div>
  </AuthFormFrame>
}

function LoadingPage() {
  return <main className="auth-page"><div className="auth-loading" role="status">Memeriksa sesi akun...</div></main>
}

function Redirect({ to, navigate }) {
  useEffect(() => { navigate(to, { replace: true }) }, [to, navigate])
  return <LoadingPage />
}

function PortalDashboard({ navigate, search, path }) {
  const { user, profile, company, signOut } = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const leave = async () => {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Gagal keluar dari akun:', error)
      setLogoutError('Tidak dapat keluar dari akun. Coba lagi.')
    }
  }

  return <Suspense fallback={<LoadingPage />}>
    <PortalWorkspace
      profile={{ ...profile, email: profile.email || user.email }}
      company={company}
      roleLabel={roleLabels[profile.role]}
      path={path}
      search={search}
      onNavigate={navigate}
      onSignOut={leave}
      logoutError={logoutError}
    />
  </Suspense>
}

function ProtectedPortal({ portalRoute, navigate, search, path }) {
  const { user, profile, loading, isConfigured } = useAuth()
  if (loading) return <LoadingPage />
  if (!isConfigured || !user || !profile) return <Redirect to="/login" navigate={navigate} />
  if (!portalRoute.allowedRoles.includes(profile.role)) return <Redirect to={dashboardPath(profile.role)} navigate={navigate} />
  return <PortalDashboard navigate={navigate} search={search} path={path} />
}

function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname))
  const [search, setSearch] = useState(() => window.location.search)
  const [notice, setNotice] = useState('')
  const navigate = useCallback((destination, { replace = false } = {}) => {
    const target = new URL(destination, window.location.origin)
    const nextPath = normalizePath(target.pathname)
    const nextUrl = `${nextPath}${target.search}${target.hash}`
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', nextUrl)
    }
    setPath(nextPath)
    setSearch(target.search)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const syncPath = () => {
      setPath(normalizePath(window.location.pathname))
      setSearch(window.location.search)
    }
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])

  const publicRoute = path === '/' || path === '/product' || path === '/news' || path.startsWith('/news/')
  const portalRoute = getPortalRoute(path)

  return <>
    {publicRoute && <PublicWebsite path={path} navigate={navigate} openRequest={() => setNotice('Permintaan demo akan tersedia setelah modul konsultasi diintegrasikan.')} />}
    {path === '/login' && <LoginPage navigate={navigate} />}
    {path === '/reset-password' && <ResetPasswordPage navigate={navigate} />}
    {portalRoute && <ProtectedPortal portalRoute={portalRoute} navigate={navigate} search={search} path={path} />}
    {!publicRoute && !['/login', '/reset-password'].includes(path) && !portalRoute && <Redirect to="/" navigate={navigate} />}
    {notice && <div className="toast-message" role="status"><CircleCheck size={17} />{notice}<button onClick={() => setNotice('')} aria-label="Tutup notifikasi"><X size={15} /></button></div>}
  </>
}

export default App
