import type { NotificationDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { useSession } from '../../auth'
import { notificationKeys, notificationsApi } from '../api/notifications-api'

function resolveDeepLink(n: NotificationDto): string {
  if (n.resourceType === 'WorkItem' && n.projectId && n.resourceId) {
    return `/projects/${n.projectId}/work-items/${n.resourceId}`
  }
  if (n.resourceType === 'Project' && n.projectId) {
    return `/projects/${n.projectId}/board`
  }
  if (n.resourceType === 'MyTasks') return '/my-tasks'
  return '/dashboard'
}

export function NotificationBell() {
  const { t } = useTranslation('notifications')
  const { formatDateTime } = useFormatters()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const listQuery = useQuery({
    queryKey: notificationKeys.list(workspaceId),
    queryFn: () => notificationsApi.list(),
    enabled: Boolean(workspaceId),
    staleTime: 30_000,
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.all(workspaceId),
      }),
  })

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.all(workspaceId),
      }),
  })

  const unreadCount = listQuery.data?.unreadCount ?? 0
  const items = listQuery.data?.items ?? []

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('bell.openAria')}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface transition-colors hover:bg-surface-muted aria-expanded:bg-surface-muted"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label={t('bell.closeAria')}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30"
          />
          <div className="fixed inset-x-3 top-20 z-40 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-3 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_48px_-20px_rgb(0_0_0/0.35)] sm:w-96">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="font-display text-sm font-semibold">
                {unreadCount > 0
                  ? t('bell.titleWithCount', { count: unreadCount })
                  : t('bell.title')}
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                >
                  <CheckCheck className="size-3.5" />
                  {t('bell.markAllRead')}
                </button>
              )}
            </div>

            <div className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.length === 0 ? (
                <p className="py-10 text-center text-xs text-text-muted">
                  {t('bell.empty')}
                </p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.isRead) markReadMutation.mutate(n.id)
                      setOpen(false)
                      void navigate(resolveDeepLink(n))
                    }}
                    className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface-muted/60 ${
                      n.isRead ? 'opacity-70' : 'bg-accent-soft/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold">{n.title}</span>
                      {!n.isRead && (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-accent" />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-text-muted">
                      {n.message}
                    </p>
                    <span className="mt-1.5 block text-[11px] text-text-muted tabular-nums">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
