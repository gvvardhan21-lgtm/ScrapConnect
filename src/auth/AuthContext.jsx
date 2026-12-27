import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import apiClient, { setAccessToken, setUnauthorizedHandler } from '../api/apiClient.js'
import { clearStoredSession, restoreSession, storeAuthResponse } from './session.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [restoreError, setRestoreError] = useState('')

  const clearAuth = useCallback(() => {
    try { clearStoredSession(window.sessionStorage) } catch { /* Storage may be unavailable in restricted browser contexts. */ }
    setToken(null)
    setUser(null)
    setAccessToken(null)
    setRestoreError('')
    setIsInitializing(false)
  }, [])

  const clearSession = useCallback(() => clearAuth(), [clearAuth])

  useEffect(() => {
    setUnauthorizedHandler(clearAuth)
    return () => setUnauthorizedHandler(null)
  }, [clearAuth])

  const restorePersistedSession = useCallback(async (signal) => {
    setIsInitializing(true)
    setRestoreError('')
    try {
      const result = await restoreSession(window.sessionStorage, async (savedToken) => {
        setToken(savedToken)
        setAccessToken(savedToken)
        const response = await apiClient.get('/auth/me', { signal })
        return response.data.data.account
      })
      if (signal?.aborted) return
      if (result.status === 'authenticated') {
        setToken(result.token)
        setAccessToken(result.token)
        setUser(result.account)
        setIsInitializing(false)
      } else if (result.status === 'unavailable') {
        setRestoreError('ScrapConnect could not verify your session because the server is temporarily unavailable.')
        // Keep the token and initialization gate so a network error does not sign the user out.
      } else {
        clearAuth()
      }
    } catch {
      if (signal?.aborted) return
      setRestoreError('ScrapConnect could not access saved session data. Try again to continue.')
    }
  }, [clearAuth])

  useEffect(() => {
    const controller = new AbortController()
    restorePersistedSession(controller.signal)
    return () => controller.abort()
  }, [restorePersistedSession])

  const acceptAuthResponse = useCallback((response) => {
    const { account, token: accessToken } = storeAuthResponse(window.sessionStorage, response)
    setToken(accessToken)
    setAccessToken(accessToken)
    setUser(account)
    setRestoreError('')
    setIsInitializing(false)
    return account
  }, [])

  const login = useCallback(async (credentials) => {
    const response = await apiClient.post('/auth/login', credentials)
    return acceptAuthResponse(response)
  }, [acceptAuthResponse])

  const registerCustomer = useCallback(async (details) => {
    const response = await apiClient.post('/auth/register/customer', details)
    return acceptAuthResponse(response)
  }, [acceptAuthResponse])

  const registerDealer = useCallback(async (details) => {
    const response = await apiClient.post('/auth/register/dealer', details)
    return acceptAuthResponse(response)
  }, [acceptAuthResponse])

  const logout = useCallback(async () => {
    try {
      if (token) await apiClient.post('/auth/logout')
    } finally {
      clearAuth()
    }
  }, [clearAuth, token])

  const value = useMemo(() => ({
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isInitializing,
    restoreError,
    retrySessionRestore: () => restorePersistedSession(),
    login,
    registerCustomer,
    registerDealer,
    logout,
    clearSession,
  }), [user, token, isInitializing, restoreError, login, registerCustomer, registerDealer, logout, clearSession, restorePersistedSession])

  return <AuthContext.Provider value={value}>
    {isInitializing ? <main className="grid min-h-screen place-items-center bg-paper px-5" aria-live="polite"><div className="w-full max-w-sm rounded-2xl border border-border bg-white p-6 text-center shadow-sm">{restoreError ? <><p role="alert" className="text-sm text-muted">{restoreError}</p><button type="button" onClick={() => restorePersistedSession()} className="mt-4 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest/90">Retry session check</button></> : <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted"><LoaderCircle size={17} className="animate-spin text-forest"/>Checking your ScrapConnect session…</p>}</div></main> : children}
  </AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
