import { supabase } from '../lib/supabase'

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

export async function getProfileByUserId(userId) {
  const { data, error } = await getClient()
    .from('profiles')
    .select('id, full_name, email, role, company_id, is_active')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

export async function getCompanyById(companyId) {
  const { data, error } = await getClient()
    .from('companies')
    .select('id, name, code')
    .eq('id', companyId)
    .single()
  if (error) throw error
  return data
}
