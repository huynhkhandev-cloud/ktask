import { PROJECT_STATUSES, PROJECT_TYPES, type ProjectSettings, type ProjectStatus, type ProjectType } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { IdCard, Settings2, Upload } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSession } from '../../../auth'
import { Button } from '../../../../shared/ui/button'
import { ColorSwatches } from '../../../../shared/ui/color-swatches'
import { Banner } from '../../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { Switch } from '../../../../shared/ui/switch'
import { projectKeys, projectsApi } from '../../api/projects-api'
import { useProjectContext } from '../../context/project-context'
import { useSettingsNotice } from './use-settings-notice'

export function GeneralSection() {
  const { t } = useTranslation('projects')
  const { project, workspaceId } = useProjectContext()
  const { user } = useSession()
  const queryClient = useQueryClient()
  const { notice, succeed, fail } = useSettingsNotice()

  // General form state
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description ?? '')
  const [color, setColor] = useState(project.color)
  const [type, setType] = useState<ProjectType>(project.type)
  const [status, setStatus] = useState<ProjectStatus>(project.status)
  const [groupId, setGroupId] = useState(project.projectGroupId ?? '')
  const [definitionOfDone, setDefinitionOfDone] = useState(
    project.definitionOfDone ?? '',
  )
  const [settings, setSettings] = useState<ProjectSettings>(project.settings)

  const isWorkspaceAdmin = user?.workspaceRole === 'WorkspaceOwner' || user?.workspaceRole === 'WorkspaceAdmin'
  const isDirty =
    name !== project.name ||
    description !== (project.description ?? '') ||
    color !== project.color ||
    type !== project.type ||
    status !== project.status ||
    groupId !== (project.projectGroupId ?? '') ||
    definitionOfDone !== (project.definitionOfDone ?? '') ||
    JSON.stringify(settings) !== JSON.stringify(project.settings)

  const groupsQuery = useQuery({
    queryKey: projectKeys.groups(workspaceId),
    queryFn: () => projectsApi.listGroups(),
    enabled: Boolean(workspaceId),
  })

  const invalidateProject = () => {
    void queryClient.invalidateQueries({
      queryKey: projectKeys.detail(workspaceId, project.id),
    })
    void queryClient.invalidateQueries({ queryKey: projectKeys.all(workspaceId) })
  }

  const updateProjectMutation = useMutation({
    mutationFn: async () => {
      await projectsApi.update(project.id, {
        name: name.trim(),
        description: description.trim() || null,
        color,
        type,
        status,
        definitionOfDone: definitionOfDone.trim() || null,
        settings,
      })
      if (isWorkspaceAdmin && groupId !== (project.projectGroupId ?? '')) {
        await projectsApi.assignGroup(project.id, {
          projectGroupId: groupId || null,
        })
      }
    },
    onSuccess: () => {
      succeed(t('settings.notices.saved'))
      invalidateProject()
    },
    onError: fail(t('settings.notices.saveError')),
  })

  const uploadIconMutation = useMutation({
    mutationFn: (file: File) => projectsApi.uploadIcon(project.id, file),
    onSuccess: () => {
      succeed(t('settings.notices.iconUpdated'))
      invalidateProject()
    },
    onError: fail(t('settings.notices.iconError')),
  })

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        updateProjectMutation.mutate()
      }}
      className="grid min-w-0 gap-3"
    >
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <SettingsCard
        icon={IdCard}
        title={t('settings.general.identity')}
        description={<Trans i18nKey="settings.general.keyPermanent" ns="projects" values={{ key: project.key }} components={{ key: <span className="font-bold" /> }} />}
        aside={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-xs font-bold hover:border-accent">
            <Upload className="size-3.5" aria-hidden="true" />
            {uploadIconMutation.isPending ? t('settings.general.uploading') : t('settings.general.uploadIcon')}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) uploadIconMutation.mutate(file)
              }}
            />
          </label>
        }
      >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="set-name" label={t('createDialog.fields.name')}>
                <Input
                  id="set-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </FormField>
              <div className="grid content-start gap-1.5">
                <span className="text-xs font-bold">{t('createDialog.fields.accentColor')}</span>
                <ColorSwatches value={color} onChange={setColor} label={t('createDialog.fields.accentColor')} customLabel={t('settings.general.customColor')} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="set-type" label={t('createDialog.fields.methodology')}>
                <Select
                  id="set-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as ProjectType)}
                >
                  {PROJECT_TYPES.map((projectType) => (
                    <option key={projectType} value={projectType}>
                      {t(`enums.types.${projectType}`, { defaultValue: projectType })}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="set-status" label={t('settings.general.status')}>
                <Select
                  id="set-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`enums.statuses.${s}`, { defaultValue: s })}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="set-group" label={t('createDialog.fields.projectGroup')}>
                <Select
                  id="set-group"
                  value={groupId}
                  disabled={!isWorkspaceAdmin}
                  onChange={(e) => setGroupId(e.target.value)}
                >
                  <option value="">{t('createDialog.fields.noGroup')}</option>
                  {(groupsQuery.data ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.code}] {g.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <FormField id="set-desc" label={t('createDialog.fields.description')}>
              <Textarea
                id="set-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            <FormField
              id="set-dod"
              label={t('createDialog.fields.definitionOfDone')}
            >
              <Textarea
                id="set-dod"
                rows={3}
                value={definitionOfDone}
                onChange={(e) => setDefinitionOfDone(e.target.value)}
              />
            </FormField>

      </SettingsCard>

      <SettingsCard icon={Settings2} title={t('settings.general.delivery')} description={t('settings.general.deliveryToggles')}>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {(
                  [
                    'storyPoints',
                    'velocity',
                    'burndown',
                    'scopeChangeDuringSprint',
                    'requireScopeChangeReason',
                    'cycleTime',
                    'leadTime',
                    'agingAlerts',
                    'swimlanes',
                    'urgentLane',
                    'unplannedWork',
                  ] as const
                ).map((key) => (
            <Switch
              key={key}
              label={t(`settings.general.toggles.${key}`)}
              checked={Boolean(settings[key])}
              onChange={(checked) => setSettings((prev) => ({ ...prev, [key]: checked }))}
            />
          ))}
        </div>
        <div className="grid gap-3 rounded-2xl bg-surface-muted p-3 sm:grid-cols-2">
                <FormField
                  id="set-sprint-days"
                  label={t('settings.general.sprintDurationDays')}
                >
                  <Input
                    id="set-sprint-days"
                    type="number"
                    min={1}
                    max={90}
                    value={settings.sprintDurationDays}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        sprintDurationDays: Math.max(1, Number(e.target.value) || 14),
                      }))
                    }
                  />
                </FormField>
                <FormField
                  id="set-aging-days"
                  label={t('settings.general.agingAlertDays')}
                >
                  <Input
                    id="set-aging-days"
                    type="number"
                    min={1}
                    max={90}
                    value={settings.agingAlertDays}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        agingAlertDays: Math.max(1, Number(e.target.value) || 3),
                      }))
                    }
                  />
                </FormField>
        </div>
      </SettingsCard>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-3 rounded-full border border-line bg-white px-3 py-2 shadow-lg dark:bg-[#1b2230]">
        <span className="mr-auto pl-2 text-xs font-bold text-accent" role="status">
          {isDirty ? t('settings.general.unsaved') : ''}
        </span>
        <Button type="submit" size="sm" disabled={updateProjectMutation.isPending}>
          {updateProjectMutation.isPending ? t('settings.general.saving') : t('settings.general.saveChanges')}
        </Button>
      </div>
    </form>
  )
}
