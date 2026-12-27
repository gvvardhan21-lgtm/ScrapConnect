import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'
import { dashboardPath } from './routeHelpers.js'
import { protectedRouteState } from './session.js'

export function ProtectedRoute() {
  const { user, isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()
  const state = protectedRouteState({ isInitializing, user })
  if (state === 'loading') return null
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location, message: 'Please sign in to continue.' }} />
  }
  return <Outlet />
}

export function RoleBasedRoute({ allowedRoles }) {
  const { user, isInitializing } = useAuth()
  const state = protectedRouteState({ isInitializing, user, allowedRoles })
  if (state === 'loading') return null
  if (state === 'unauthenticated') return <Navigate to="/login" replace />
  if (state === 'wrong-role') return <Navigate to={dashboardPath(user.role)} replace />
  return <Outlet />
}

export function PublicRoute() {
  const { isAuthenticated, user, isInitializing } = useAuth()
  if (isInitializing) return null
  if (isAuthenticated) return <Navigate to={dashboardPath(user.role)} replace />
  return <Outlet />
}
