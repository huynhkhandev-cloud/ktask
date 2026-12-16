import type { ReactNode } from 'react'
import { Navigate, Outlet, useSearchParams } from 'react-router'
import { useSession } from '../features/auth'
import { hasNavAccess, type NavAccess } from './navigation'

export function GuestOnlyRoute() {
  const { isAuthenticated, isPending } = useSession()
  const [params] = useSearchParams()
  if (isPending) return null
  if (isAuthenticated) {
    // Signing in flips this guard before the form can navigate, so honor returnTo here too.
    const returnTo = params.get('returnTo')
    const isLocalPath = returnTo !== null && /^\/(?![/\\])/.test(returnTo)
    return <Navigate to={isLocalPath ? returnTo : '/dashboard'} replace />
  }
  return <Outlet />
}

export function RequireAccess({
  access,
  children,
}: {
  access: NavAccess
  children: ReactNode
}) {
  const flags = useSession()
  if (!hasNavAccess(access, flags)) {
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}
