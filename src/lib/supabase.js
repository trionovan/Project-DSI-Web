import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const placeholderValue = /YOUR_PROJECT_ID|YOUR_SUPABASE_|YOUR_ANON|YOUR-PROJECT|YOUR-ANON|REPLACE_WITH|PLACEHOLDER/i
const supportedAnonKey = /^(?:eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sb_publishable_[A-Za-z0-9_-]+|sb_temp_[A-Za-z0-9_-]+)$/

export const isSupabaseConfigured = Boolean(
  supabaseUrl
    && supabaseAnonKey
    && !placeholderValue.test(supabaseUrl)
    && !placeholderValue.test(supabaseAnonKey)
    && supportedAnonKey.test(supabaseAnonKey),
)
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null
