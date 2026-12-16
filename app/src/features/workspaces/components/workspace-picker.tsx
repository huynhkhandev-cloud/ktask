import type { CurrentUserResponse } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, LogOut, Mail, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import {
  reloadIntoWorkspace,
  setActiveWorkspaceId,
} from '../../../shared/lib/workspace-storage'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { authApi } from '../../auth'
import { workspacesApi } from '../api/workspaces-api'
import { CreateWorkspaceDialog } from './create-workspace-dialog'

export function WorkspacePicker({ user }: { user: CurrentUserResponse }) {
  const { t } = useTranslation('workspaces')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)

  const pickMutation = useMutation({
    mutationFn: async (workspaceId: string) => {
      await workspacesApi.selectLastWorkspace(workspaceId)
      return workspaceId
    },
    onSuccess: (workspaceId) => {
      reloadIntoWorkspace(workspaceId, '/dashboard')
    },
  })

  const resendMutation = useMutation({
    mutationFn: () => authApi.resendVerification(),
  })

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      setActiveWorkspaceId(null)
      queryClient.clear()
      void navigate('/login', { replace: true })
    },
  })

  const hasWorkspaces = user.workspaces.length > 0
  const maxWorkspaces = user.maxOwnedWorkspaces ?? 3
  const blockedByVerification =
    !user.canCreateWorkspace &&
    (user.workspaceCreateBlockedReason === 'emailNotVerified' ||
      (!user.workspaceCreateBlockedReason && !user.emailVerified))
  const blockedByLimit =
    !user.canCreateWorkspace &&
    user.workspaceCreateBlockedReason === 'limitReached'

  const heading = hasWorkspaces
    ? t('picker.title')
    : blockedByVerification
      ? t('picker.verifyTitle')
      : t('picker.emptyTitle')

  return (
    <div className="grid min-h-dvh place-items-center bg-app-bg p-6">
      <div className="w-full max-w-lg border border-line bg-surface p-8">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-text-muted uppercase">
              Ktask
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">
              {heading}
            </h1>
            <p className="mt-1 text-sm text-text-muted">
              {t('picker.signedInAs', {
                name: user.displayName,
                email: user.email,
              })}
            </p>
          </div>
          {hasWorkspaces && user.canCreateWorkspace && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {t('picker.newButton')}
            </Button>
          )}
        </div>

        {pickMutation.error && (
          <div className="mt-4">
            <Banner tone="error">{translateApiError(pickMutation.error, t)}</Banner>
          </div>
        )}

        {resendMutation.error && (
          <div className="mt-4">
            <Banner tone="error">{translateApiError(resendMutation.error, t)}</Banner>
          </div>
        )}

        {resendMutation.isSuccess && (
          <div className="mt-4">
            <Banner tone="success">{t('picker.verificationSent')}</Banner>
          </div>
        )}

        {!hasWorkspaces ? (
          <div className="mt-6 grid gap-4">
            {blockedByVerification ? (
              <>
                <p className="text-sm text-text-muted">
                  {t('picker.verifyBody', { email: user.email })}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    disabled={resendMutation.isPending}
                    onClick={() => resendMutation.mutate()}
                  >
                    <Mail className="size-4" aria-hidden="true" />
                    {resendMutation.isPending
                      ? t('picker.sendingVerification')
                      : t('picker.resendVerification')}
                  </Button>
                </div>
              </>
            ) : blockedByLimit ? (
              <Banner tone="info">
                {t('picker.limitReached', { limit: maxWorkspaces })}
              </Banner>
            ) : (
              <>
                <p className="text-sm text-text-muted">{t('picker.emptyBody')}</p>
                <div>
                  <Button type="button" onClick={() => setCreateOpen(true)}>
                    <Plus className="size-4" aria-hidden="true" />
                    {t('picker.createFirst')}
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {blockedByLimit && (
              <div className="mt-4">
                <Banner tone="info">
                  {t('picker.limitReached', { limit: maxWorkspaces })}
                </Banner>
              </div>
            )}

            {blockedByVerification && (
              <div className="mt-4">
                <Banner tone="info">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{t('picker.verifyHint')}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={resendMutation.isPending}
                      onClick={() => resendMutation.mutate()}
                    >
                      {resendMutation.isPending
                        ? t('picker.sendingVerification')
                        : t('picker.resendVerification')}
                    </Button>
                  </div>
                </Banner>
              </div>
            )}

            <ul className="mt-6 grid gap-2">
              {user.workspaces.map((ws) => (
                <li key={ws.id}>
                  <button
                    type="button"
                    disabled={pickMutation.isPending}
                    onClick={() => pickMutation.mutate(ws.id)}
                    className="flex w-full items-center justify-between gap-3 border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-accent hover:bg-accent-soft/40 disabled:opacity-50"
                  >
                    <span className="flex items-center gap-3">
                      <Building2 className="size-4 text-accent" aria-hidden="true" />
                      <span>
                        <span className="block text-sm font-medium text-text">
                          {ws.name}
                        </span>
                        <span className="block text-xs text-text-muted">
                          /{ws.slug}
                        </span>
                      </span>
                    </span>
                    <Badge tone={ws.role === 'WorkspaceOwner' ? 'accent' : 'neutral'}>
                      {t(`roles.${ws.role}`, { defaultValue: ws.role })}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-6 flex justify-end border-t border-line pt-4">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            {t('picker.signOut')}
          </Button>
        </div>
      </div>

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
