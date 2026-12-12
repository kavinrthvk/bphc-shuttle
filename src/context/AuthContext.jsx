import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { BITS_DOMAIN, isBitsEmail } from '../lib/format'

const PENDING_ACTION_KEY = 'bphc_shuttle_pending_action'
const DOMAIN_ERROR_KEY = 'bphc_shuttle_domain_error'
const VALID_ROLES = new Set(['owner', 'ops', 'gate'])

function normalizeRole(raw) {
  if (!raw || typeof raw !== 'string') return null
  const clean = raw.trim().toLowerCase()
  return VALID_ROLES.has(clean) ? clean : null
}

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [adminRole, setAdminRole] = useState(null)
  const [adminLoading, setAdminLoading] = useState(false)
  const [domainError, setDomainError] = useState(() => {
    try {
      return sessionStorage.getItem(DOMAIN_ERROR_KEY) || ''
    } catch {
      return ''
    }
  })
  const [authModal, setAuthModal] = useState({
    open: false,
    reason: '',
    redirectPath: '/',
  })

  const clearDomainError = useCallback(() => {
    setDomainError('')
    try {
      sessionStorage.removeItem(DOMAIN_ERROR_KEY)
    } catch {
      // ignore
    }
  }, [])

  const checkAdminStatus = useCallback(async (email) => {
    if (!email) {
      setAdminRole(null)
      setAdminLoading(false)
      return null
    }
    setAdminLoading(true)
    try {
      // Primary: use get_admin_role() RPC (works across all RLS policies)
      const { data: rpcRole, error: rpcErr } = await supabase.rpc('get_admin_role')
      const parsedRpc = normalizeRole(rpcRole)
      if (!rpcErr && parsedRpc) {
        setAdminRole(parsedRpc)
        return parsedRpc
      }

      // Fallback: read own row from admin_users
      const normalized = email.trim().toLowerCase()
      const { data, error } = await supabase
        .from('admin_users')
        .select('email, role')
        .ilike('email', normalized)
        .maybeSingle()

      if (error || !data?.email) {
        setAdminRole(null)
        return null
      }
      const fallbackRole = normalizeRole(data.role) || 'gate'
      setAdminRole(fallbackRole)
      return fallbackRole
    } catch {
      setAdminRole(null)
      return null
    } finally {
      setAdminLoading(false)
    }
  }, [])

  const handleSession = useCallback(
    async (nextSession) => {
      if (!nextSession?.user) {
        setSession(null)
        setUser(null)
        setAdminRole(null)
        setLoading(false)
        return
      }

      const email = nextSession.user.email || ''
      if (!isBitsEmail(email)) {
        const msg = `Please sign in with your @${BITS_DOMAIN} Google account`
        setDomainError(msg)
        try {
          sessionStorage.setItem(DOMAIN_ERROR_KEY, msg)
          sessionStorage.removeItem(PENDING_ACTION_KEY)
        } catch {
          // ignore
        }
        setSession(null)
        setUser(null)
        setAdminRole(null)
        setLoading(false)
        await supabase.auth.signOut()
        return
      }

      clearDomainError()
      setSession(nextSession)
      setUser(nextSession.user)
      setLoading(false)
      await checkAdminStatus(email)
    },
    [checkAdminStatus, clearDomainError]
  )

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        handleSession(data?.session || null)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        handleSession(nextSession)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [handleSession])

  const openAuthPrompt = useCallback((reason, pendingAction = null, redirectPath = null) => {
    if (pendingAction) {
      try {
        sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(pendingAction))
      } catch {
        // ignore
      }
    }
    setAuthModal({
      open: true,
      reason: reason || 'Sign in with your BITS Hyderabad Google account to continue.',
      redirectPath: redirectPath || window.location.pathname,
    })
  }, [])

  const closeAuthPrompt = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }))
  }, [])

  const consumePendingAction = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_ACTION_KEY)
      if (!raw) return null
      sessionStorage.removeItem(PENDING_ACTION_KEY)
      return JSON.parse(raw)
    } catch {
      return null
    }
  }, [])

  const signInWithBitsGoogle = useCallback(
    async (redirectPath) => {
      clearDomainError()
      const targetPath = redirectPath || authModal.redirectPath || window.location.pathname
      const redirectTo = `${window.location.origin}${targetPath.startsWith('/') ? targetPath : '/'}`

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          queryParams: {
            hd: BITS_DOMAIN,
            prompt: 'select_account',
          },
          redirectTo,
        },
      })
      if (error) {
        throw error
      }
    },
    [authModal.redirectPath, clearDomainError]
  )

  const signOut = useCallback(async () => {
    try {
      sessionStorage.removeItem(PENDING_ACTION_KEY)
    } catch {
      // ignore
    }
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
    setAdminRole(null)
  }, [])

  const recheckAdmin = useCallback(() => {
    if (user?.email) {
      return checkAdminStatus(user.email)
    }
    return Promise.resolve(null)
  }, [checkAdminStatus, user])

  const value = {
    session,
    user,
    loading,
    adminRole,
    isAdmin: Boolean(adminRole),
    adminLoading,
    domainError,
    clearDomainError,
    authModal,
    openAuthPrompt,
    closeAuthPrompt,
    consumePendingAction,
    signInWithBitsGoogle,
    signOut,
    recheckAdmin,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
