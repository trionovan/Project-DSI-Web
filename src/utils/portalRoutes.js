const customerPages = {
  beranda: 'Beranda',
  layanan: 'Layanan',
  kontrak: 'Kontrak',
  billing: 'Billing',
  proyek: 'Proyek',
  konsultasi: 'Konsultasi',
  support: 'Support',
  'knowledge-base': 'Knowledge Base',
}

const employeePages = {
  dashboard: 'Dashboard',
  crm: 'CRM',
  konsultasi: 'Konsultasi',
  proposal: 'Proposal',
  finance: 'Finance',
  proyek: 'Proyek',
  support: 'Support',
  laporan: 'Laporan',
  admin: 'Admin',
}

const customerSlugs = Object.fromEntries(Object.entries(customerPages).map(([slug, section]) => [section, slug]))
const employeeSlugs = Object.fromEntries(Object.entries(employeePages).map(([slug, section]) => [section, slug]))

export function dashboardPath(role) {
  if (role === 'customer') return '/portal/customer/beranda'
  if (role === 'executive') return '/portal/executive/dashboard'
  return '/portal/dashboard'
}

export function portalPagePath(role, section, conversationId = '') {
  const isCustomer = role === 'customer'
  const isExecutive = role === 'executive'
  const slug = (isCustomer ? customerSlugs : employeeSlugs)[section]
  if (!slug) return dashboardPath(role)

  const root = isCustomer ? '/portal/customer' : isExecutive ? '/portal/executive' : '/portal'
  return `${root}/${slug}${section === 'Konsultasi' && conversationId ? `/${encodeURIComponent(conversationId)}` : ''}`
}

export function getPortalRoute(path) {
  const segments = path.split('/').filter(Boolean)
  if (segments[0] !== 'portal') return null

  if (segments[1] === 'customer') {
    const slug = segments[2] || 'beranda'
    const section = customerPages[slug]
    if (!section) return null
    return {
      allowedRoles: ['customer'],
      section,
      conversationId: section === 'Konsultasi' ? segments[3] || '' : '',
    }
  }

  if (segments[1] === 'executive') {
    const slug = segments[2] || 'dashboard'
    const section = employeePages[slug]
    if (!section) return null
    return {
      allowedRoles: ['executive'],
      section,
      conversationId: section === 'Konsultasi' ? segments[3] || '' : '',
    }
  }

  const section = employeePages[segments[1]]
  if (!section) return null
  return {
    allowedRoles: ['sales', 'consultant', 'project_manager', 'finance', 'technical_support', 'hr', 'admin', 'super_admin'],
    section,
    conversationId: section === 'Konsultasi' ? segments[2] || '' : '',
  }
}
