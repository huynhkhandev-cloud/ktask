import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Tags, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../../shared/ui/button'
import { ColorSwatches } from '../../../../shared/ui/color-swatches'
import { Banner } from '../../../../shared/ui/display'
import { FormField, Input } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { SETTINGS_FORM } from '../../../../shared/ui/settings-styles'
import { projectKeys, projectsApi } from '../../api/projects-api'
import { useProjectContext } from '../../context/project-context'
import { useSettingsNotice } from './use-settings-notice'
import { useConfirmDelete } from '../../../../shared/ui/use-confirm-delete'

export function LabelsSection() {
  const { t } = useTranslation('projects')
  const { project, labels, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const { notice, succeed, fail } = useSettingsNotice()
  const [askDelete, confirmDialog] = useConfirmDelete()

  // Label add state
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState('#FF4B0B')

  const createLabelMutation = useMutation({
    mutationFn: () =>
      projectsApi.createLabel(project.id, {
        name: newLabelName.trim(),
        color: newLabelColor,
      }),
    onSuccess: () => {
      setNewLabelName('')
      succeed(t('settings.notices.labelCreated'))
      void queryClient.invalidateQueries({
        queryKey: projectKeys.labels(workspaceId, project.id),
      })
    },
    onError: fail(t('settings.notices.labelCreateError')),
  })

  const deleteLabelMutation = useMutation({
    mutationFn: (labelId: string) => projectsApi.deleteLabel(project.id, labelId),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: projectKeys.labels(workspaceId, project.id),
      }),
    onError: fail(t('settings.notices.labelDeleteError')),
  })

  return (
    <SettingsCard icon={Tags} title={t('settings.labels.heading')} description={t('settings.labels.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {labels.length === 0 ? (
        <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center text-sm text-text-muted">{t('settings.labels.empty')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2 rounded-2xl bg-surface-muted p-3">
          {labels.map((label) => (
            <li key={label.id} className="inline-flex items-center gap-2 rounded-full border-2 bg-surface py-1 pr-1 pl-3 text-xs font-bold" style={{ borderColor: label.color }}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
              {label.name}
              <button type="button" aria-label={t('settings.labels.deleteLabelAria', { name: label.name })} onClick={() => askDelete(label.name, () => deleteLabelMutation.mutate(label.id))} className="grid size-6 place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-red-600">
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!newLabelName.trim()) return
          createLabelMutation.mutate()
        }}
        className={SETTINGS_FORM}
      >
        <FormField id="lbl-name" label={t('settings.labels.nameLabel')}>
          <Input id="lbl-name" value={newLabelName} onChange={(e) => setNewLabelName(e.target.value)} placeholder={t('settings.labels.namePlaceholder')} maxLength={50} required />
        </FormField>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ColorSwatches value={newLabelColor} onChange={setNewLabelColor} label={t('settings.labels.colorLabel')} customLabel={t('settings.general.customColor')} />
          <Button type="submit" size="sm" disabled={createLabelMutation.isPending}>
            <Plus className="size-3.5" />
            {t('settings.labels.addLabel')}
          </Button>
        </div>
      </form>
      {confirmDialog}
    </SettingsCard>
  )
}
