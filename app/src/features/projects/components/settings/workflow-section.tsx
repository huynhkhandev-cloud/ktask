import { WORKFLOW_STATUS_CATEGORIES, type WorkflowStatusCategory } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowRight, ArrowUp, Plus, Trash2, Workflow } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../../shared/ui/button'
import { ColorSwatches } from '../../../../shared/ui/color-swatches'
import { Badge, Banner } from '../../../../shared/ui/display'
import { FormField, Input, Select } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { ICON_BUTTON, SETTINGS_FORM, SETTINGS_LIST, SETTINGS_ROW } from '../../../../shared/ui/settings-styles'
import { projectKeys, projectsApi } from '../../api/projects-api'
import { useProjectContext } from '../../context/project-context'
import { useSettingsNotice } from './use-settings-notice'
import { useConfirmDelete } from '../../../../shared/ui/use-confirm-delete'

export function WorkflowSection() {
  const { t } = useTranslation('projects')
  const { project, workflow, statuses, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const { notice, succeed, fail } = useSettingsNotice()
  const [askDelete, confirmDialog] = useConfirmDelete()

  // Workflow add state
  const [newStatusName, setNewStatusName] = useState('')
  const [newStatusCategory, setNewStatusCategory] =
    useState<WorkflowStatusCategory>('InProgress')
  const [newStatusColor, setNewStatusColor] = useState('#2563EB')
  const [newStatusWip, setNewStatusWip] = useState('')

  const addStatusMutation = useMutation({
    mutationFn: () =>
      projectsApi.addWorkflowStatus(project.id, workflow!.id, {
        name: newStatusName.trim(),
        category: newStatusCategory,
        color: newStatusColor,
        wipLimit: newStatusWip ? Number(newStatusWip) : null,
      }),
    onSuccess: () => {
      setNewStatusName('')
      setNewStatusWip('')
      succeed(t('settings.notices.statusAdded'))
      void queryClient.invalidateQueries({
        queryKey: projectKeys.workflows(workspaceId, project.id),
      })
    },
    onError: fail(t('settings.notices.statusAddError')),
  })

  const reorderMutation = useMutation({
    mutationFn: (orderedStatusIds: string[]) =>
      projectsApi.reorderWorkflowStatuses(project.id, workflow!.id, {
        orderedStatusIds,
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: projectKeys.workflows(workspaceId, project.id),
      }),
    onError: fail(t('settings.notices.statusReorderError')),
  })

  const updateWipMutation = useMutation({
    mutationFn: ({ statusId, wipLimit }: { statusId: string; wipLimit: number | null }) =>
      projectsApi.updateWipLimit(project.id, workflow!.id, statusId, { wipLimit }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: projectKeys.workflows(workspaceId, project.id),
      }),
    onError: fail(t('settings.notices.wipError')),
  })

  const deleteStatusMutation = useMutation({
    mutationFn: (statusId: string) =>
      projectsApi.deleteWorkflowStatus(project.id, workflow!.id, statusId),
    onSuccess: () => {
      succeed(t('settings.notices.statusRemoved'))
      void queryClient.invalidateQueries({
        queryKey: projectKeys.workflows(workspaceId, project.id),
      })
    },
    onError: fail(t('settings.notices.statusDeleteError')),
  })

  function moveStatus(index: number, delta: -1 | 1) {
    const target = index + delta
    if (target < 0 || target >= statuses.length) return
    const next = [...statuses]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    reorderMutation.mutate(next.map((s) => s.id))
  }

  if (!workflow) return null

  return (
    <SettingsCard icon={Workflow} title={t('settings.workflow.heading', { name: workflow.name })} description={t('settings.workflow.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <ol aria-label={t('settings.workflow.flowAria')} className="flex flex-wrap items-center gap-2">
        {statuses.map((st, idx) => (
          <li key={st.id} className="flex items-center gap-2">
            {idx > 0 && <ArrowRight className="size-3.5 text-text-muted" aria-hidden="true" />}
            <span className="rounded-full border-2 px-3 py-1 text-xs font-bold" style={{ borderColor: st.color }}>
              {st.name}
            </span>
          </li>
        ))}
      </ol>

      <ul className={SETTINGS_LIST}>
        {statuses.map((st, idx) => (
          <li key={st.id} className={SETTINGS_ROW}>
            <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: st.color }} />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <span className="text-sm font-bold">{st.name}</span>
              <Badge>{t(`enums.workflowCategories.${st.category}`, { defaultValue: st.category })}</Badge>
            </div>
            <label className="flex items-center gap-1.5 text-xs text-text-muted">
              {t('settings.workflow.wipLabel')}
              <input
                type="number"
                min={1}
                max={1000}
                defaultValue={st.wipLimit ?? ''}
                placeholder="∞"
                onBlur={(e) => {
                  const raw = e.target.value.trim()
                  const next = raw ? Number(raw) : null
                  if (next !== st.wipLimit) updateWipMutation.mutate({ statusId: st.id, wipLimit: next })
                }}
                className="w-16 rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold text-text"
              />
            </label>
            <div className="flex">
              <button type="button" className={ICON_BUTTON} aria-label={t('settings.workflow.moveUpAria', { name: st.name })} disabled={idx === 0 || reorderMutation.isPending} onClick={() => moveStatus(idx, -1)}>
                <ArrowUp className="size-4" />
              </button>
              <button type="button" className={ICON_BUTTON} aria-label={t('settings.workflow.moveDownAria', { name: st.name })} disabled={idx === statuses.length - 1 || reorderMutation.isPending} onClick={() => moveStatus(idx, 1)}>
                <ArrowDown className="size-4" />
              </button>
              <button type="button" className={`${ICON_BUTTON} hover:!text-red-600`} aria-label={t('settings.workflow.deleteStatusAria', { name: st.name })} disabled={statuses.length <= 1 || deleteStatusMutation.isPending} onClick={() => askDelete(st.name, () => deleteStatusMutation.mutate(st.id))}>
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!newStatusName.trim()) return
          addStatusMutation.mutate()
        }}
        className={SETTINGS_FORM}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_11rem_7rem]">
          <FormField id="wf-name" label={t('settings.workflow.newStatusLabel')}>
            <Input id="wf-name" value={newStatusName} onChange={(e) => setNewStatusName(e.target.value)} placeholder={t('settings.workflow.newStatusPlaceholder')} required />
          </FormField>
          <FormField id="wf-cat" label={t('settings.workflow.categoryLabel')}>
            <Select id="wf-cat" value={newStatusCategory} onChange={(e) => setNewStatusCategory(e.target.value as WorkflowStatusCategory)}>
              {WORKFLOW_STATUS_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`enums.workflowCategories.${c}`, { defaultValue: c })}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="wf-wip" label={t('settings.workflow.wipLabel')}>
            <Input id="wf-wip" type="number" min={1} placeholder="∞" value={newStatusWip} onChange={(e) => setNewStatusWip(e.target.value)} />
          </FormField>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ColorSwatches value={newStatusColor} onChange={setNewStatusColor} label={t('settings.workflow.colorLabel')} customLabel={t('settings.general.customColor')} />
          <Button type="submit" size="sm" disabled={addStatusMutation.isPending}>
            <Plus className="size-3.5" />
            {t('settings.workflow.addButton')}
          </Button>
        </div>
      </form>
      {confirmDialog}
    </SettingsCard>
  )
}
