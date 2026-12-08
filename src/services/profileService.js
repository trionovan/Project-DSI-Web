import { supabase } from '../lib/supabase'

function getClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  return supabase
}

export async function getCurrentProfile() {
  const { data, error } = await getClient().rpc('get_my_profile')
  if (error) throw error
  if (!data?.length) throw new Error('Profil akun tidak ditemukan.')
  return data[0]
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
