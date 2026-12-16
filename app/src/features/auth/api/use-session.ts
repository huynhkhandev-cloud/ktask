import { useQuery } from '@tanstack/react-query'
import { ApiError } from '../../../shared/lib/api-client'
import { authApi, authKeys } from './auth-api'

export function useSession() {
  const query = useQuery({
    queryKey: authKeys.me,
    queryFn: async () => {
      try {
        return await authApi.me()
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null
        }
        throw error
      }
    },
    retry: false,
    staleTime: 30_000,
  })

  const user = query.data ?? null
  const role = user?.workspaceRole ?? null

  return {
    ...query,
    user,
    isAuthenticated: user !== null,
    isWorkspaceOwner: role === 'WorkspaceOwner',
    isAdminOrOwner: role === 'WorkspaceOwner' || role === 'WorkspaceAdmin',
    isStakeholder: role === 'WorkspaceStakeholder',
    isMember: role !== null,
    isPlatformAdmin: user?.isPlatformAdmin ?? false,
  }
}
