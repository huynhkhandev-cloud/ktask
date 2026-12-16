import type { CurrentUserResponse } from '@ktask/contracts'
import { useMutation } from '@tanstack/react-query'
import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { reloadIntoWorkspace } from '../../../shared/lib/workspace-storage'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../shared/ui/dropdown-menu'
import { workspacesApi } from '../api/workspaces-api'
import { CreateWorkspaceDialog } from './create-workspace-dialog'

export function WorkspaceSwitcher({ user }: { user: CurrentUserResponse }) {
  const { t } = useTranslation('workspaces')
  const [createOpen, setCreateOpen] = useState(false)

  const switchMutation = useMutation({
    mutationFn: async (workspaceId: string) => {
      await workspacesApi.selectLastWorkspace(workspaceId)
      return workspaceId
    },
    onSuccess: (workspaceId) => {
      reloadIntoWorkspace(workspaceId, '/dashboard')
    },
  })

  const current = user.workspaces.find((ws) => ws.id === user.currentWorkspaceId)
  const name = current?.name ?? t('switcher.noWorkspace')

  return (
    <div className="flex min-w-0 items-center">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`${t('switcher.activeWorkspaceAria')}: ${name}`}
            disabled={switchMutation.isPending}
            className="flex h-11 min-w-0 items-center gap-2.5 rounded-full border border-line px-1.5 transition-colors hover:bg-surface-muted data-[state=open]:border-accent data-[state=open]:bg-surface-muted disabled:opacity-60 sm:pr-3.5"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
              <Building2 className="size-4" aria-hidden="true" />
            </span>
            <span className="max-w-56 truncate text-sm font-bold max-sm:hidden">{name}</span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-text-muted max-sm:hidden" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <div className="max-h-[50dvh] overflow-y-auto">
            {user.workspaces.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-text-muted">{t('switcher.noWorkspace')}</p>
            ) : (
              user.workspaces.map((ws) => (
                <DropdownMenuItem
                  key={ws.id}
                  onSelect={() => {
                    if (ws.id !== user.currentWorkspaceId) switchMutation.mutate(ws.id)
                  }}
                >
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft font-bold text-accent uppercase">
                    {ws.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{ws.name}</span>
                  {ws.id === user.currentWorkspaceId ? <Check className="size-4 shrink-0 text-accent" aria-hidden="true" /> : null}
                </DropdownMenuItem>
              ))
            )}
          </div>
          {user.canCreateWorkspace ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg border border-dashed border-line">
                  <Plus className="size-4" />
                </span>
                <span className="text-sm font-bold">{t('switcher.newWorkspace')}</span>
              </DropdownMenuItem>
            </>
          ) : user.workspaceCreateBlockedReason === 'limitReached' ? (
            <>
              <DropdownMenuSeparator />
              <p className="px-2.5 py-2 text-xs text-text-muted">
                {t('switcher.limitReached', {
                  limit: user.maxOwnedWorkspaces ?? 3,
                })}
              </p>
            </>
          ) : !user.emailVerified ? (
            <>
              <DropdownMenuSeparator />
              <p className="px-2.5 py-2 text-xs text-text-muted">
                {t('switcher.verifyToCreate')}
              </p>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
