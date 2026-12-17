import {
  OAUTH_PROVIDER_LABELS,
  type PlatformUserDto,
  type PlatformUserFilter,
  type SystemRole,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Unlock,
  UserCheck,
  UserCog,
  UserX,
  Users,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { pushToast } from '../../../shared/lib/toast-store'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Avatar, Badge, Banner } from '../../../shared/ui/display'
import { Input, Select } from '../../../shared/ui/form-controls'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { useSession } from '../../auth'
import { workspaceKeys, workspacesApi } from '../api/workspaces-api'

const PAGE_SIZE = 20

export function PlatformUsersView() {
  const { t } = useTranslation('workspaces')
  const { formatDate, formatDateTime } = useFormatters()
  const { user: currentUser } = useSession()
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()

  const [statusFilter, setStatusFilter] = useState<PlatformUserFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<PlatformUserDto | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const usersQuery = useQuery({
    queryKey: workspaceKeys.platformUsers({
      search: search.trim(),
      status: statusFilter,
      page,
    }),
    queryFn: () =>
      workspacesApi.listPlatformUsers({
        search: search.trim() || undefined,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      }),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['platform', 'users'] })
  }

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      patch,
    }: {
      userId: string
      patch: {
        isActive?: boolean
        systemRole?: SystemRole
        verifyEmail?: boolean
        unlock?: boolean
      }
    }) => workspacesApi.updatePlatformUser(userId, patch),
    onSuccess: (updated) => {
      setDialogError(null)
      setSelected(updated)
      pushToast({
        tone: 'success',
        title: t('platformUsers.notices.updated'),
      })
      invalidate()
    },
    onError: (err) => {
      setDialogError(translateApiError(err, t))
    },
  })

  const revokeSessionsMutation = useMutation({
    mutationFn: (userId: string) =>
      workspacesApi.revokePlatformUserSessions(userId),
    onSuccess: () => {
      setDialogError(null)
      pushToast({
        tone: 'success',
        title: t('platformUsers.notices.sessionsRevoked'),
      })
    },
    onError: (err) => {
      setDialogError(translateApiError(err, t))
    },
  })

  const data = usersQuery.data
  const items = data?.items ?? []
  const stats = data?.stats ?? {
    total: 0,
    active: 0,
    inactive: 0,
    unverified: 0,
    locked: 0,
    admins: 0,
  }
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))

  const statCards = [
    {
      label: t('platformUsers.stats.total'),
      value: stats.total,
      icon: Users,
      color: '#d63a00',
    },
    {
      label: t('platformUsers.stats.active'),
      value: stats.active,
      icon: CircleCheck,
      color: '#15915f',
    },
    {
      label: t('platformUsers.stats.unverified'),
      value: stats.unverified,
      icon: ShieldAlert,
      color: '#d97706',
    },
    {
      label: t('platformUsers.stats.admins'),
      value: stats.admins,
      icon: Shield,
      color: '#2a78d6',
    },
  ]

  const filters: Array<{
    id: PlatformUserFilter
    label: string
    icon: typeof Users
    count: number
  }> = [
    {
      id: 'all',
      label: t('platformUsers.filters.all'),
      icon: Users,
      count: stats.total,
    },
    {
      id: 'active',
      label: t('platformUsers.filters.active'),
      icon: UserCheck,
      count: stats.active,
    },
    {
      id: 'unverified',
      label: t('platformUsers.filters.unverified'),
      icon: MailCheck,
      count: stats.unverified,
    },
    {
      id: 'inactive',
      label: t('platformUsers.filters.inactive'),
      icon: UserX,
      count: stats.inactive,
    },
    {
      id: 'locked',
      label: t('platformUsers.filters.locked'),
      icon: Lock,
      count: stats.locked,
    },
    {
      id: 'admins',
      label: t('platformUsers.filters.admins'),
      icon: Shield,
      count: stats.admins,
    },
  ]

  const openManage = (u: PlatformUserDto) => {
    setDialogError(null)
    setSelected(u)
  }

  const isSelectedSelf = selected !== null && selected.id === currentUser?.id

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">
          {t('platformUsers.title')}
        </h1>
        <div
          role="group"
          aria-label={t('platformUsers.filterAria')}
          className="flex gap-1 overflow-x-auto lg:grid"
        >
          {filters.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              aria-pressed={statusFilter === id}
              onClick={() => {
                setStatusFilter(id)
                setPage(1)
              }}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${statusFilter === id ? '' : 'hover:bg-surface'}`}
            >
              {statusFilter === id && (
                <motion.span
                  layoutId="platform-users-filter"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft"
                />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{label}</span>
              <span className="ml-auto pr-1 text-xs text-text-muted tabular-nums">
                {count}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">
          {t('platformUsers.description')}
        </p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="max-lg:self-start"
          onClick={() => void usersQuery.refetch()}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {t('platformUsers.refresh')}
        </Button>
      </div>

      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-7">
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon, color }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4"
            >
              <span
                className="grid size-11 shrink-0 place-items-center rounded-2xl"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="grid">
                <dd className="text-3xl font-extrabold tracking-tighter tabular-nums">
                  {value}
                </dd>
                <dt className="text-xs text-text-muted">{label}</dt>
              </div>
            </div>
          ))}
        </dl>

        <label className="relative justify-self-start">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t('platformUsers.search')}
            placeholder={t('platformUsers.search')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="h-9 w-72 !rounded-full !pl-10"
          />
        </label>

        {usersQuery.isPending ? (
          <p className="text-sm text-text-muted">{t('platformUsers.loading')}</p>
        ) : usersQuery.isError ? (
          <Banner tone="error">{t('platformUsers.loadError')}</Banner>
        ) : items.length === 0 ? (
          <p className="rounded-3xl bg-surface-muted px-4 py-10 text-center text-sm text-text-muted">
            {t('platformUsers.empty')}
          </p>
        ) : (
          <motion.ul
            key={`${statusFilter}-${page}`}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid gap-3"
          >
            {items.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-4 transition-colors hover:border-accent/60"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar
                    id={u.id}
                    name={u.displayName}
                    src={u.avatarUrl}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-text">
                        {u.displayName}
                      </span>
                      <span className="font-mono text-xs text-text-muted">
                        @{u.username}
                      </span>
                      {u.isPlatformAdmin && (
                        <Badge tone="accent">
                          {t('platformUsers.badges.platformAdmin')}
                        </Badge>
                      )}
                      {!u.isActive ? (
                        <Badge tone="danger">
                          {t('platformUsers.badges.suspended')}
                        </Badge>
                      ) : u.isLocked ? (
                        <Badge tone="warning">
                          {t('platformUsers.badges.locked')}
                        </Badge>
                      ) : (
                        <Badge tone="success">
                          {t('platformUsers.badges.active')}
                        </Badge>
                      )}
                      {u.emailVerified ? (
                        <Badge tone="neutral">
                          {t('platformUsers.badges.verified')}
                        </Badge>
                      ) : (
                        <Badge tone="warning">
                          {t('platformUsers.badges.unverified')}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-text-muted">
                      {u.email}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="size-3" aria-hidden="true" />
                        {t('platformUsers.workspaceSummary', {
                          owned: u.ownedWorkspaceCount,
                          total: u.workspaceCount,
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="size-3" aria-hidden="true" />
                        {[
                          ...(u.hasPassword
                            ? [t('platformUsers.authMethods.password')]
                            : []),
                          ...u.providers.map((p) =>
                            OAUTH_PROVIDER_LABELS[p],
                          ),
                        ].join(' · ') || '—'}
                      </span>
                      <span>
                        {t('platformUsers.joinedOn', {
                          date: formatDate(u.createdAt),
                        })}
                      </span>
                      {u.lastLoginAt && (
                        <span>
                          {t('platformUsers.lastLogin', {
                            date: formatDateTime(u.lastLoginAt),
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => openManage(u)}
                >
                  <UserCog className="size-3.5" aria-hidden="true" />
                  {t('platformUsers.manage')}
                </Button>
              </li>
            ))}
          </motion.ul>
        )}

        {totalPages > 1 && (
          <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-xs text-text-muted">
            <span>
              {t('platformUsers.pagination', {
                page,
                totalPages,
                total: data?.total ?? 0,
              })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                {t('platformUsers.previous')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t('platformUsers.next')}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        maxWidth="lg"
        title={
          selected
            ? t('platformUsers.dialog.title', { name: selected.displayName })
            : ''
        }
        description={
          selected ? `${selected.email} · @${selected.username}` : undefined
        }
      >
        {selected && (
          <div className="grid gap-5">
            {dialogError && <Banner tone="error">{dialogError}</Banner>}

            {/* System role */}
            <div className="grid gap-2 border-b border-line pb-4">
              <label
                htmlFor="platform-user-role"
                className="text-xs font-semibold tracking-wider text-text-muted uppercase"
              >
                {t('platformUsers.dialog.systemRoleLabel')}
              </label>
              <Select
                id="platform-user-role"
                value={selected.systemRole}
                disabled={
                  isSelectedSelf ||
                  selected.isAllowlistAdmin ||
                  updateMutation.isPending
                }
                onChange={(e) =>
                  updateMutation.mutate({
                    userId: selected.id,
                    patch: { systemRole: e.target.value as SystemRole },
                  })
                }
              >
                <option value="User">
                  {t('platformUsers.dialog.roleUser')}
                </option>
                <option value="SystemAdmin">
                  {t('platformUsers.dialog.roleSystemAdmin')}
                </option>
              </Select>
              {selected.isAllowlistAdmin && (
                <p className="text-xs text-text-muted">
                  {t('platformUsers.dialog.allowlistHint')}
                </p>
              )}
              {isSelectedSelf && (
                <p className="text-xs text-text-muted">
                  {t('platformUsers.dialog.selfHint')}
                </p>
              )}
            </div>

            {/* Quick account controls */}
            <div className="grid gap-2 border-b border-line pb-4">
              <p className="text-xs font-semibold tracking-wider text-text-muted uppercase">
                {t('platformUsers.dialog.actionsHeading')}
              </p>
              <div className="flex flex-wrap gap-2">
                {!selected.emailVerified && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        userId: selected.id,
                        patch: { verifyEmail: true },
                      })
                    }
                  >
                    <MailCheck className="size-3.5" aria-hidden="true" />
                    {t('platformUsers.dialog.verifyEmail')}
                  </Button>
                )}

                {selected.isLocked && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        userId: selected.id,
                        patch: { unlock: true },
                      })
                    }
                  >
                    <Unlock className="size-3.5" aria-hidden="true" />
                    {t('platformUsers.dialog.unlockAccount')}
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={revokeSessionsMutation.isPending}
                  onClick={() => revokeSessionsMutation.mutate(selected.id)}
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  {t('platformUsers.dialog.revokeSessions')}
                </Button>

                {selected.isActive ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={isSelectedSelf || updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        userId: selected.id,
                        patch: { isActive: false },
                      })
                    }
                  >
                    <UserX className="size-3.5" aria-hidden="true" />
                    {t('platformUsers.dialog.suspendAccount')}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        userId: selected.id,
                        patch: { isActive: true },
                      })
                    }
                  >
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    {t('platformUsers.dialog.reactivateAccount')}
                  </Button>
                )}
              </div>
            </div>

            {/* Workspaces list */}
            <div className="grid gap-2">
              <p className="text-xs font-semibold tracking-wider text-text-muted uppercase">
                {t('platformUsers.dialog.workspacesHeading', {
                  count: selected.workspaceCount,
                })}
              </p>
              {selected.workspaces.length === 0 ? (
                <p className="text-xs text-text-muted">
                  {t('platformUsers.dialog.noWorkspaces')}
                </p>
              ) : (
                <ul className="divide-y divide-line border border-line text-xs">
                  {selected.workspaces.map((ws) => (
                    <li
                      key={ws.id}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="truncate font-medium">
                        {ws.name}{' '}
                        <span className="font-mono text-text-muted">
                          /{ws.slug}
                        </span>
                      </span>
                      <Badge
                        tone={
                          ws.role === 'WorkspaceOwner' ? 'accent' : 'neutral'
                        }
                      >
                        {t(`roles.${ws.role}`, { defaultValue: ws.role })}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
