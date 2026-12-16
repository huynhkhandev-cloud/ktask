import { PROJECT_ROLES, type ProjectRole } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { workspaceKeys, workspacesApi } from '../../../workspaces'
import { Button } from '../../../../shared/ui/button'
import { Avatar, Banner } from '../../../../shared/ui/display'
import { FormField, Select } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { ICON_BUTTON, SETTINGS_FORM, SETTINGS_LIST, SETTINGS_ROW } from '../../../../shared/ui/settings-styles'
import { projectKeys, projectsApi } from '../../api/projects-api'
import { useProjectContext } from '../../context/project-context'
import { useSettingsNotice } from './use-settings-notice'
import { useConfirmDelete } from '../../../../shared/ui/use-confirm-delete'

export function MembersSection() {
  const { t } = useTranslation('projects')
  const { project, members, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const { notice, succeed, fail } = useSettingsNotice()
  const [askDelete, confirmDialog] = useConfirmDelete()

  // Member add state
  const [addMemberUserId, setAddMemberUserId] = useState('')
  const [addMemberRole, setAddMemberRole] = useState<ProjectRole>('Developer')

  const workspaceMembersQuery = useQuery({
    queryKey: workspaceKeys.members(workspaceId),
    queryFn: () => workspacesApi.listMembers(),
    enabled: Boolean(workspaceId),
  })

  const addMemberMutation = useMutation({
    mutationFn: () =>
      projectsApi.addMember(project.id, {
        userId: addMemberUserId,
        role: addMemberRole,
      }),
    onSuccess: () => {
      setAddMemberUserId('')
      succeed(t('settings.notices.memberAdded'))
      void queryClient.invalidateQueries({
        queryKey: projectKeys.members(workspaceId, project.id),
      })
    },
    onError: fail(t('settings.notices.memberAddError')),
  })

  const updateMemberRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: ProjectRole }) =>
      projectsApi.updateMemberRole(project.id, memberId, { role }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: projectKeys.members(workspaceId, project.id),
      }),
    onError: fail(t('settings.notices.memberRoleError')),
  })

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => projectsApi.removeMember(project.id, memberId),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: projectKeys.members(workspaceId, project.id),
      }),
    onError: fail(t('settings.notices.memberRemoveError')),
  })

  const memberUserIds = new Set(members.map((m) => m.userId))
  const availableWorkspaceMembers = (workspaceMembersQuery.data ?? []).filter((wm) => !memberUserIds.has(wm.userId))

  return (
    <SettingsCard icon={UsersRound} title={t('settings.members.heading')} description={t('settings.members.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!addMemberUserId) return
          addMemberMutation.mutate()
        }}
        className={`${SETTINGS_FORM} sm:grid-cols-[1fr_180px_auto] sm:items-end`}
      >
        <FormField id="pm-user" label={t('settings.members.workspaceMemberLabel')}>
          <Select
            id="pm-user"
            value={addMemberUserId}
            onChange={(e) => setAddMemberUserId(e.target.value)}
            required
          >
            <option value="">{t('settings.members.selectMemberPlaceholder')}</option>
            {availableWorkspaceMembers.map((wm) => (
              <option key={wm.userId} value={wm.userId}>
                {wm.displayName} (@{wm.username})
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="pm-role" label={t('settings.members.projectRoleLabel')}>
          <Select
            id="pm-role"
            value={addMemberRole}
            onChange={(e) => setAddMemberRole(e.target.value as ProjectRole)}
          >
            {PROJECT_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`enums.roles.${r}`, { defaultValue: r })}
              </option>
            ))}
          </Select>
        </FormField>
        <Button
          type="submit"
          disabled={!addMemberUserId || addMemberMutation.isPending}
        >
          {t('settings.members.addMember')}
        </Button>
      </form>

      <ul className={SETTINGS_LIST}>
        {members.map((m) => (
          <li key={m.id} className={`${SETTINGS_ROW} justify-between`}>
            <div className="flex items-center gap-3">
              <Avatar
                id={m.userId}
                name={m.displayName}
                src={m.avatarUrl}
                size="sm"
              />
              <div>
                <p className="text-sm font-medium">{m.displayName}</p>
                <p className="text-xs text-text-muted">
                  @{m.username} · {m.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select
                aria-label={t('settings.members.roleForAria', {
                  name: m.displayName,
                })}
                value={m.role}
                onChange={(e) =>
                  updateMemberRoleMutation.mutate({
                    memberId: m.id,
                    role: e.target.value as ProjectRole,
                  })
                }
                className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
              >
                {PROJECT_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`enums.roles.${r}`, { defaultValue: r })}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                className={`${ICON_BUTTON} hover:!text-red-600`}
                aria-label={t('settings.members.removeMemberAria', {
                  name: m.displayName,
                })}
                onClick={() => askDelete(m.displayName, () => removeMemberMutation.mutate(m.id))}
                disabled={removeMemberMutation.isPending}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {confirmDialog}
    </SettingsCard>
  )
}
