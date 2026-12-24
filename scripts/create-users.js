import { createClient } from '@supabase/supabase-js'

const required = [
  'VITE_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SEED_CUSTOMER_EMAIL',
  'SEED_CUSTOMER_PASSWORD',
  'SEED_CUSTOMER_NAME',
  'SEED_SECOND_CUSTOMER_EMAIL',
  'SEED_SECOND_CUSTOMER_PASSWORD',
  'SEED_SECOND_CUSTOMER_NAME',
  'SEED_ADMIN_EMAIL',
  'SEED_ADMIN_PASSWORD',
  'SEED_ADMIN_NAME',
  'SEED_SUPER_ADMIN_EMAIL',
  'SEED_SUPER_ADMIN_PASSWORD',
  'SEED_SUPER_ADMIN_NAME',
]

const missing = required.filter(key => !process.env[key])
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
}

const optionalSeedDefinitions = [
  { prefix: 'SEED_THIRD_CUSTOMER', role: 'customer', companyCode: 'bintang-packaging' },
  { prefix: 'SEED_FOURTH_CUSTOMER', role: 'customer', companyCode: 'garmen-jaya' },
  { prefix: 'SEED_SUPPORT', role: 'technical_support' },
  { prefix: 'SEED_FINANCE', role: 'finance' },
  { prefix: 'SEED_PM', role: 'project_manager' },
]
const optionalSeedAccounts = optionalSeedDefinitions.flatMap(({ prefix, role, companyCode }) => {
  const keys = [`${prefix}_EMAIL`, `${prefix}_PASSWORD`, `${prefix}_NAME`]
  const values = keys.map(key => process.env[key] || '')
  if (values.every(value => !value.trim())) return []
  const missingKeys = keys.filter(key => !process.env[key]?.trim())
  if (missingKeys.length) {
    throw new Error(`Optional ${role} account requires all fields: ${missingKeys.join(', ')}`)
  }
  return [{
    prefix,
    email: process.env[`${prefix}_EMAIL`].trim(),
    password: process.env[`${prefix}_PASSWORD`],
    name: process.env[`${prefix}_NAME`].trim(),
    role,
    companyCode,
    companyId: null,
  }]
})

const placeholders = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SEED_CUSTOMER_PASSWORD',
  'SEED_SECOND_CUSTOMER_PASSWORD',
  'SEED_ADMIN_PASSWORD',
  'SEED_SUPER_ADMIN_PASSWORD',
  ...optionalSeedAccounts.map(account => `${account.prefix}_PASSWORD`),
].filter(key => /YOUR_|REPLACE_WITH|PLACEHOLDER/i.test(process.env[key]))
const exampleEmails = [
  'SEED_CUSTOMER_EMAIL',
  'SEED_SECOND_CUSTOMER_EMAIL',
  'SEED_ADMIN_EMAIL',
  'SEED_SUPER_ADMIN_EMAIL',
  ...optionalSeedAccounts.map(account => `${account.prefix}_EMAIL`),
].filter(key => process.env[key].trim().toLowerCase().endsWith('@example.com'))
if (placeholders.length || exampleEmails.length) {
  throw new Error(`Replace template values before provisioning: ${[...placeholders, ...exampleEmails].join(', ')}`)
}

if (!/^(?:eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sb_secret_[A-Za-z0-9_-]+)$/.test(process.env.SUPABASE_SERVICE_ROLE_KEY)) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY must be a legacy service-role JWT or an sb_secret_ key.')
}

const accountEmails = [
  process.env.SEED_CUSTOMER_EMAIL,
  process.env.SEED_SECOND_CUSTOMER_EMAIL,
  process.env.SEED_ADMIN_EMAIL,
  process.env.SEED_SUPER_ADMIN_EMAIL,
  ...optionalSeedAccounts.map(account => account.email),
].map(email => email.trim().toLowerCase())
if (new Set(accountEmails).size !== accountEmails.length) {
  throw new Error('Each seeded account must use a unique email address.')
}

const passwordKeys = [
  'SEED_CUSTOMER_PASSWORD',
  'SEED_SECOND_CUSTOMER_PASSWORD',
  'SEED_ADMIN_PASSWORD',
  'SEED_SUPER_ADMIN_PASSWORD',
  ...optionalSeedAccounts.map(account => `${account.prefix}_PASSWORD`),
]
for (const key of passwordKeys) {
  if (process.env[key].length < 8) throw new Error(`${key} must contain at least 8 characters.`)
}

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function findOrCreateUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase()
  let page = 1
  let existingUser = null

  while (!existingUser) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    existingUser = data.users.find(user => user.email?.toLowerCase() === normalizedEmail) ?? null
    if (existingUser || data.users.length < 1000) break
    page += 1
  }

  if (existingUser) {
    const { data, error } = await supabase.auth.admin.updateUserById(existingUser.id, {
      password,
      email_confirm: true,
    })
    if (error) throw error
    return data.user
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
  })
  if (error) throw error
  return data.user
}

async function main() {
  const requiredCompanyCodes = ['nusantara-tekstil', 'sinar-elektronik']
  const optionalCompanyCodes = optionalSeedAccounts
    .map(account => account.companyCode)
    .filter(Boolean)
  const companyCodes = [...new Set([...requiredCompanyCodes, ...optionalCompanyCodes])]
  const { data: companies, error: companiesError } = await supabase
    .from('companies')
    .select('id, code')
    .in('code', companyCodes)
  if (companiesError) throw companiesError

  const companyIds = new Map(companies.map(company => [company.code, company.id]))
  for (const code of companyCodes) {
    if (!companyIds.has(code)) {
      const seedFile = optionalCompanyCodes.includes(code) ? 'seed_demo.sql' : 'seed.sql'
      throw new Error(`Company "${code}" is missing. Run supabase/${seedFile} first.`)
    }
  }

  const accounts = [
    { email: process.env.SEED_CUSTOMER_EMAIL, password: process.env.SEED_CUSTOMER_PASSWORD, name: process.env.SEED_CUSTOMER_NAME, role: 'customer', companyId: companyIds.get('nusantara-tekstil') },
    { email: process.env.SEED_SECOND_CUSTOMER_EMAIL, password: process.env.SEED_SECOND_CUSTOMER_PASSWORD, name: process.env.SEED_SECOND_CUSTOMER_NAME, role: 'customer', companyId: companyIds.get('sinar-elektronik') },
    { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD, name: process.env.SEED_ADMIN_NAME, role: 'admin', companyId: null },
    { email: process.env.SEED_SUPER_ADMIN_EMAIL, password: process.env.SEED_SUPER_ADMIN_PASSWORD, name: process.env.SEED_SUPER_ADMIN_NAME, role: 'super_admin', companyId: null },
    ...optionalSeedAccounts.map(account => ({
      ...account,
      companyId: account.companyCode ? companyIds.get(account.companyCode) : null,
    })),
  ]

  for (const account of accounts) {
    const user = await findOrCreateUser(account.email, account.password)
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      full_name: account.name.trim(),
      email: account.email.trim().toLowerCase(),
      role: account.role,
      company_id: account.companyId,
      is_active: true,
    }, { onConflict: 'id' })
    if (error) throw error
    console.log(`Provisioned ${account.role}: ${account.email.trim().toLowerCase()}`)
  }
}

main().catch(error => {
  console.error(`User provisioning failed: ${error.message}`)
  process.exitCode = 1
})
