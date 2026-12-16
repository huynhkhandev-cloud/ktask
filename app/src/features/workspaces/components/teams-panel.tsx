import {
  type UpdateMemberRoleInput,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { History, Mail, MailPlus, Search, UserPlus, Users, UsersRound } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Avatar, Banner } from '../../../shared/ui/display'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { EmptyState } from '../../../shared/ui/empty-state'
import { Input } from '../../../shared/ui/form-controls'
import { PageHeader } from '../../../shared/ui/page-header'
import { SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'
import { useSession } from '../../auth'
import { workspaceKeys, workspacesApi } from '../api/workspaces-api'
import { MemberCard } from './member-card'
import { InviteDialog } from './invite-dialog'
import { RoleCards } from './role-cards'
import { TeamsHero } from './teams-hero'

type View = 'members' | 'invitations' | 'former'

export function TeamsPanel() {
  const { t } = useTranslation('workspaces')
  const { formatDate } = useFormatters()
  const { user, isAdminOrOwner } = useSession()
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()
  const [view, setView] = useState<View>('members')
  const workspaceId = user?.currentWorkspaceId ?? null
  const [inviteOpen, setInviteOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [askDelete, confirmDialog] = useConfirmDelete()

  const membersQuery = useQuery({
    queryKey: workspaceKeys.members(workspaceId),
    queryFn: () => workspacesApi.listMembers(),
    enabled: Boolean(workspaceId),
  })

  const invitationsQuery = useQuery({
    queryKey: workspaceKeys.invitations(workspaceId),
    queryFn: () => workspacesApi.listInvitations(),
    enabled: Boolean(workspaceId) && isAdminOrOwner,
  })

  const formerUsersQuery = useQuery({
    queryKey: workspaceKeys.formerUsers(workspaceId),
    queryFn: () => workspacesApi.listFormerUsers(),
    enabled: Boolean(workspaceId) && isAdminOrOwner,
  })

  const roleMutation = useMutation({
    mutationFn: ({
      memberId,
      role,
    }: {
      memberId: string
      role: UpdateMemberRoleInput['role']
    }) => workspacesApi.updateMemberRole(memberId, { role }),
    onSuccess: async () => {
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) })
    },
    onError: (err) => setActionError(translateApiError(err, t)),
  })

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => workspacesApi.removeMember(memberId),
    onSuccess: async () => {
      setActionError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) }),
        queryClient.invalidateQueries({ queryKey: workspaceKeys.formerUsers(workspaceId) }),
      ])
    },
    onError: (err) => setActionError(translateApiError(err, t)),
  })

  const readdMutation = useMutation({
    mutationFn: (userId: string) =>
      workspacesApi.addMember({ userId, role: 'WorkspaceMember' }),
    onSuccess: async () => {
      setActionError(null)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) }),
        queryClient.invalidateQueries({ queryKey: workspaceKeys.formerUsers(workspaceId) }),
      ])
    },
    onError: (err) => setActionError(translateApiError(err, t)),
  })

  const revokeInviteMutation = useMutation({
    mutationFn: (id: string) => workspacesApi.revokeInvitation(id),
    onSuccess: async () => {
      setActionError(null)
      await queryClient.invalidateQueries({
        queryKey: workspaceKeys.invitations(workspaceId),
      })
    },
    onError: (err) => setActionError(translateApiError(err, t)),
  })

  if (!workspaceId) {
    return (
      <>
        <PageHeader
          title={t('teams.title')}
          description={t('teams.emptyDescription')}
        />
        <EmptyState
          icon={Users}
          title={t('teams.noWorkspaceTitle')}
          hint={t('teams.noWorkspaceHint')}
        />
      </>
    )
  }

  const members = membersQuery.data ?? []
  const invitations = invitationsQuery.data ?? []
  const formerUsers = formerUsersQuery.data?.items ?? []
  const needle = search.trim().toLowerCase()
  const shown = members.filter(
    (member) => (!roleFilter || member.role === roleFilter) && (!needle || `${member.displayName} ${member.email}`.toLowerCase().includes(needle)),
  )

  const views = [
    { id: 'members' as const, icon: UsersRound, count: members.length },
    ...(isAdminOrOwner
      ? [
          { id: 'invitations' as const, icon: Mail, count: invitations.length },
          { id: 'former' as const, icon: History, count: formerUsers.length },
        ]
      : []),
  ]
  const openInvite = () => setInviteOpen(true)

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('teams.title')}</h1>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {views.map(({ id, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${view === id ? '' : 'hover:bg-surface'}`}
            >
              {view === id && (
                <motion.span layoutId="teams-view" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft" />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{t(`teams.views.${id}`)}</span>
              <span className="ml-auto pr-1 text-xs text-text-muted tabular-nums">{count}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('teams.description')}</p>
        {isAdminOrOwner && (
          <Button size="sm" className="max-lg:self-start" onClick={openInvite}>
            <MailPlus className="size-3.5" aria-hidden="true" />
            {t('teams.inviteMember')}
          </Button>
        )}
      </div>

      <motion.div
        key={view}
        initial={reduce ? false : { opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-w-0 flex-col gap-5 p-5 sm:p-7"
      >
        <h2 className="text-3xl font-extrabold tracking-tighter">{t(`teams.views.${view}`)}</h2>
        {actionError && <Banner tone="error">{actionError}</Banner>}

        {view === 'members' && (
          <>
            {members.length > 0 && (
              <>
                <TeamsHero members={members} canInvite={isAdminOrOwner} onInvite={openInvite} />
                <RoleCards members={members} value={roleFilter} onChange={setRoleFilter} />
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="mr-auto text-sm font-extrabold">{t('teams.membersHeading', { count: shown.length })}</h3>
                  {roleFilter && (
                    <button type="button" className="text-xs font-bold text-accent" onClick={() => setRoleFilter('')}>
                      {t('teams.clearFilter')}
                    </button>
                  )}
                  <label className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                    <Input type="search" aria-label={t('teams.searchAria')} placeholder={t('teams.search')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-64 !rounded-full !pl-10" />
                  </label>
                </div>
              </>
            )}
            {membersQuery.isPending ? (
              <p className="text-sm text-text-muted">{t('teams.loadingMembers')}</p>
            ) : membersQuery.isError ? (
              <Banner tone="error">{translateApiError(membersQuery.error, t)}</Banner>
            ) : members.length === 0 ? (
              <p className="text-sm text-text-muted">{t('teams.noMembers')}</p>
            ) : shown.length === 0 ? (
              <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center text-sm text-text-muted">{t('teams.noMatch')}</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {shown.map((member) => (
                  <MemberCard
                    key={member.id}
                    member={member}
                    isSelf={member.userId === user?.id}
                    canManage={isAdminOrOwner}
                    busy={roleMutation.isPending || removeMutation.isPending}
                    onRoleChange={(role) => roleMutation.mutate({ memberId: member.id, role })}
                    onRemove={() => askDelete(member.displayName, () => removeMutation.mutate(member.id))}
                  />
                ))}
              </ul>
            )}
          </>
        )}

        {view === 'invitations' && (
          <ul className={SETTINGS_LIST}>
            {invitationsQuery.isPending ? (
              <li className="px-1 py-2 text-sm text-text-muted">{t('teams.loadingInvitations')}</li>
            ) : invitations.length === 0 ? (
              <li className="px-1 py-2 text-sm text-text-muted">{t('teams.noInvitations')}</li>
            ) : (
              invitations.map((inv) => (
                <li key={inv.id} className={SETTINGS_ROW}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-muted text-accent">
                    <Mail className="size-4" aria-hidden="true" />
                  </span>
                  <div className="grid min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{inv.displayName ? `${inv.displayName} (${inv.email})` : inv.email}</p>
                    <p className="text-xs text-text-muted">
                      {t('teams.invitationMeta', {
                        role: t(`roles.${inv.role}`, { defaultValue: inv.role }),
                        inviter: inv.invitedByDisplayName,
                        date: formatDate(inv.expiresAt),
                      })}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" disabled={revokeInviteMutation.isPending} onClick={() => askDelete(inv.email, () => revokeInviteMutation.mutate(inv.id))}>
                    {t('teams.revoke')}
                  </Button>
                </li>
              ))
            )}
          </ul>
        )}

        {view === 'former' &&
          (formerUsers.length === 0 ? (
            <p className="rounded-3xl bg-surface-muted px-4 py-10 text-center text-sm text-text-muted">{t('teams.noFormer')}</p>
          ) : (
            <ul className={SETTINGS_LIST}>
              {formerUsers.map((person) => (
                <li key={person.id} className={SETTINGS_ROW}>
                  <Avatar id={person.id} name={person.displayName} src={person.avatarUrl} size="sm" />
                  <div className="grid min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{person.displayName}</p>
                    <p className="truncate text-xs text-text-muted">{person.email}</p>
                  </div>
                  <Button variant="secondary" size="sm" disabled={readdMutation.isPending} onClick={() => readdMutation.mutate(person.id)}>
                    <UserPlus className="size-3.5" aria-hidden="true" />
                    {t('teams.restoreMember')}
                  </Button>
                </li>
              ))}
            </ul>
          ))}
      </motion.div>

      <InviteDialog open={inviteOpen} workspaceId={workspaceId} onClose={() => setInviteOpen(false)} onInvited={() => setActionError(null)} />
      {confirmDialog}
    </div>
  )
}
