import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AuthContext } from './auth-context'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { getCompanyById, getCurrentProfile } from '../services/profileService'
import { useI18n } from '../i18n.jsx'

function getErrorMessage(error, fallback) {
  return error instanceof Error ? error.message : fallback
}

export function AuthProvider({ children }) {
  const { t } = useI18n()
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [company, setCompany] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authError, setAuthError] = useState('')
  const preservedSignOutError = useRef('')
  const observedUserId = useRef(null)

  const loadSession = useCallback(async (session, isActive) => {
    if (!isActive()) return
    if (!session?.user) {
      setUser(null)
      setProfile(null)
      setCompany(null)
      setAuthError(preservedSignOutError.current)
      preservedSignOutError.current = ''
      setLoading(false)
      return
    }

    setLoading(true)
    setAuthError('')
    setUser(session.user)
    try {
      const userProfile = await getCurrentProfile()
      if (!userProfile.is_active) {
        preservedSignOutError.current = t('Akun ini dinonaktifkan. Hubungi administrator DSI.')
        const { error } = await supabase.auth.signOut()
        if (error) throw error
        if (isActive()) {
          setUser(null)
          setProfile(null)
          setCompany(null)
          setAuthError(preservedSignOutError.current)
          preservedSignOutError.current = ''
        }
        return
      }

      let userCompany = null
      if (userProfile.company_id) {
        userCompany = await getCompanyById(userProfile.company_id)
      }
      if (isActive()) {
        setProfile(userProfile)
        setCompany(userCompany)
      }
    } catch (error) {
      const message = getErrorMessage(error, t('Terjadi kesalahan autentikasi.'))
      preservedSignOutError.current = message
      try {
        await supabase.auth.signOut()
      } catch (signOutError) {
        console.error('Gagal mengakhiri sesi dengan profil tidak valid:', signOutError)
      }
      if (isActive()) {
        setUser(null)
        setProfile(null)
        setCompany(null)
        setAuthError(preservedSignOutError.current)
        preservedSignOutError.current = ''
      }
    } finally {
      if (isActive()) setLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return undefined
    }

    let active = true
    let revision = 0
    const isCurrent = currentRevision => () => active && currentRevision === revision
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null
      const sameUser = nextUserId !== null && nextUserId === observedUserId.current
      if (sameUser && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN')) return

      observedUserId.current = nextUserId
      revision += 1
      const currentRevision = revision
      setTimeout(() => {
        if (active && currentRevision === revision) {
          void loadSession(session, isCurrent(currentRevision))
        }
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadSession])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error(t('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.'))
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [t])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const requestPasswordReset = useCallback(async email => {
    if (!supabase) throw new Error(t('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.'))
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  }, [t])

  const updatePassword = useCallback(async password => {
    if (!supabase) throw new Error(t('Supabase belum dikonfigurasi.'))
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  }, [t])

  const value = useMemo(() => ({
    user,
    profile,
    company,
    role: profile?.role ?? null,
    loading,
    authError,
    isConfigured: isSupabaseConfigured,
    signIn,
    signOut,
    requestPasswordReset,
    updatePassword,
  }), [user, profile, company, loading, authError, signIn, signOut, requestPasswordReset, updatePassword])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
