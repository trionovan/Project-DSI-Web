import { supabase } from '../lib/supabase'

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

function throwOnError(result) {
  if (result.error) throw result.error
  return result.data
}

export async function loadBusinessWorkspace(role, companyId) {
  const client = getClient()
  const customer = role === 'customer'
  if (customer && !companyId) {
    throw new Error('Akun customer belum terhubung ke perusahaan.')
  }
  const filterCompany = query => customer ? query.eq('company_id', companyId) : query

  const projectsQuery = filterCompany(client.from('projects')
    .select('*, company:companies!projects_company_id_fkey(id, name), phases:project_phases(id, name, sort_order, status, due_date, completed_at)')
    .order('target_date', { ascending: true, nullsFirst: false }))
  const servicesQuery = filterCompany(client.from('services')
    .select('id, company_id, package_name, status, active_until')
    .order('package_name'))
  const contractsQuery = filterCompany(client.from('contracts')
    .select('id, company_id, number, title, start_date, end_date, file_path, status')
    .order('end_date', { ascending: true, nullsFirst: false }))
  const quotationsQuery = filterCompany(client.from('quotations')
    .select('id, company_id, number, title, total, status, valid_until, created_at, company:companies!quotations_company_id_fkey(name)')
    .order('created_at', { ascending: false }))
  const invoicesQuery = filterCompany(client.from('invoices')
    .select('id, company_id, number, issue_date, due_date, total, status, items:invoice_items(id, description, qty, unit_price, subtotal), payments(id, amount, method, proof_file_path, status, submitted_by, verified_by, verified_at, notes, created_at), company:companies!invoices_company_id_fkey(name)')
    .order('due_date', { ascending: true }))
  const approvalsQuery = client.from('approvals')
    .select('id, project_id, title, description, status, requested_at, decided_by, decided_at')
    .order('requested_at', { ascending: false })
  const companiesQuery = customer
    ? client.from('companies').select('id, code, name, is_active').eq('id', companyId)
    : client.from('companies').select('id, code, name, is_active').eq('is_active', true).order('name')
  const internalQueries = customer
    ? [Promise.resolve({ data: [], error: null }), Promise.resolve({ data: [], error: null }), Promise.resolve({ data: [], error: null })]
    : [
        client.from('project_tasks').select('id, project_id, title, assignee_id, status, due_date').order('due_date', { ascending: true, nullsFirst: false }),
        client.from('project_members').select('project_id, profile_id, role_in_project'),
        role === 'admin' || role === 'super_admin' || role === 'project_manager'
          ? client.rpc('list_business_assignees')
          : Promise.resolve({ data: [], error: null }),
      ]

  const [
    projectsResult,
    servicesResult,
    contractsResult,
    quotationsResult,
    invoicesResult,
    approvalsResult,
    companiesResult,
    tasksResult,
    membersResult,
    assigneesResult,
  ] = await Promise.all([
    projectsQuery,
    servicesQuery,
    contractsQuery,
    quotationsQuery,
    invoicesQuery,
    approvalsQuery,
    companiesQuery,
    ...internalQueries,
  ])

  const projects = throwOnError(projectsResult) || []
  return {
    projects: projects.map(project => ({
      ...project,
      phases: [...(project.phases || [])].sort((a, b) => a.sort_order - b.sort_order),
    })),
    services: throwOnError(servicesResult) || [],
    contracts: throwOnError(contractsResult) || [],
    quotations: throwOnError(quotationsResult) || [],
    invoices: throwOnError(invoicesResult) || [],
    approvals: throwOnError(approvalsResult) || [],
    companies: throwOnError(companiesResult) || [],
    tasks: throwOnError(tasksResult) || [],
    members: throwOnError(membersResult) || [],
    assignees: throwOnError(assigneesResult) || [],
  }
}

export async function createBusinessProject({ companyId, name, description, startDate, targetDate, managerId }) {
  const data = await getClient().rpc('create_business_project', {
    target_company_id: companyId,
    target_name: name,
    target_description: description,
    target_start_date: startDate || null,
    target_date: targetDate || null,
    target_project_manager_id: managerId || null,
  })
  return throwOnError(data)
}

export async function updateBusinessProject(projectId, changes) {
  const { error } = await getClient().from('projects').update(changes).eq('id', projectId)
  if (error) throw error
}

export async function deleteBusinessProject(projectId) {
  const { data, error } = await getClient()
    .from('projects')
    .delete()
    .eq('id', projectId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function createBusinessPhase(projectId, phase) {
  const { data, error } = await getClient()
    .from('project_phases')
    .insert({
      project_id: projectId,
      name: phase.name,
      sort_order: phase.sort_order,
      status: phase.status,
      due_date: phase.due_date || null,
      completed_at: phase.status === 'completed' ? new Date().toISOString() : null,
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function updateBusinessPhase(phaseId, phase) {
  const { error } = await getClient()
    .from('project_phases')
    .update({
      name: phase.name,
      status: phase.status,
      due_date: phase.due_date || null,
      completed_at: phase.status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', phaseId)
  if (error) throw error
}

export async function deleteBusinessPhase(phaseId) {
  const { data, error } = await getClient()
    .from('project_phases')
    .delete()
    .eq('id', phaseId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function createBusinessTask({ projectId, title, assigneeId, dueDate }) {
  const { error } = await getClient().from('project_tasks').insert({
    project_id: projectId,
    title,
    assignee_id: assigneeId || null,
    due_date: dueDate || null,
  })
  if (error) throw error
}

export async function updateBusinessTask(taskId, changes) {
  const { error } = await getClient().from('project_tasks').update(changes).eq('id', taskId)
  if (error) throw error
}

export async function deleteBusinessTask(taskId) {
  const { error } = await getClient().from('project_tasks').delete().eq('id', taskId)
  if (error) throw error
}

export async function addBusinessProjectMember({ projectId, profileId, roleInProject }) {
  const { error } = await getClient().from('project_members').insert({
    project_id: projectId,
    profile_id: profileId,
    role_in_project: roleInProject || 'member',
  })
  if (error) throw error
}

export async function removeBusinessProjectMember(projectId, profileId) {
  const { error } = await getClient()
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('profile_id', profileId)
  if (error) throw error
}

export async function createBusinessInvoice({ companyId, number, issueDate, dueDate, items }) {
  const data = await getClient().rpc('create_business_invoice', {
    target_company_id: companyId,
    target_number: number,
    target_issue_date: issueDate,
    target_due_date: dueDate,
    target_items: items,
  })
  return throwOnError(data)
}

export async function decideBusinessApproval(approvalId, decision) {
  const { error } = await getClient().rpc('decide_business_approval', {
    target_approval_id: approvalId,
    target_decision: decision,
  })
  if (error) throw error
}
