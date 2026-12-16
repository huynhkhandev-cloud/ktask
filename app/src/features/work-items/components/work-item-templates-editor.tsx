import { ALL_WORK_ITEM_TYPES, type AnyWorkItemType } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, RotateCcw, Save } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { FormField, Textarea } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { workItemKeys, workItemsApi } from '../api/work-items-api'

export function WorkItemTemplatesEditor() {
  const { t, i18n } = useTranslation('workItems')
  const { project, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const [selectedType, setSelectedType] = useState<AnyWorkItemType>('Story')
  const [draftBody, setDraftBody] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const templatesQuery = useQuery({
    queryKey: workItemKeys.templates(workspaceId, project.id),
    queryFn: () => workItemsApi.listTemplates(project.id),
    enabled: Boolean(workspaceId),
  })

  const currentTemplate = (templatesQuery.data ?? []).find(
    (tpl) => tpl.type === selectedType,
  )
  const body = draftBody ?? currentTemplate?.body ?? ''

  const saveMutation = useMutation({
    mutationFn: () =>
      workItemsApi.saveTemplate({
        projectId: project.id,
        type: selectedType,
        body,
      }),
    onSuccess: () => {
      setDraftBody(null)
      setNotice({
        tone: 'success',
        text: t('templates.saved', {
          type: t(`types.${selectedType}`, { defaultValue: selectedType }),
        }),
      })
      void queryClient.invalidateQueries({
        queryKey: workItemKeys.templates(workspaceId, project.id),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('templates.saveError'),
      }),
  })

  const resetMutation = useMutation({
    mutationFn: () => workItemsApi.deleteTemplate(project.id, selectedType),
    onSuccess: () => {
      setDraftBody(null)
      setNotice({
        tone: 'success',
        text: t('templates.cleared', {
          type: t(`types.${selectedType}`, { defaultValue: selectedType }),
        }),
      })
      void queryClient.invalidateQueries({
        queryKey: workItemKeys.templates(workspaceId, project.id),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, i18n.t)
            : t('templates.resetError'),
      }),
  })

  return (
    <SettingsCard icon={FileText} title={t('templates.title')} description={t('templates.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <div role="group" aria-label={t('templates.typeLabel')} className="flex flex-wrap gap-1.5 rounded-2xl bg-surface-muted p-3">
        {ALL_WORK_ITEM_TYPES.map((itemType) => (
          <button
            key={itemType}
            type="button"
            aria-pressed={selectedType === itemType}
            onClick={() => {
              setNotice(null)
              setDraftBody(null)
              setSelectedType(itemType)
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${selectedType === itemType ? 'bg-[#d63a00] text-white' : 'bg-surface text-text-muted hover:text-text'}`}
          >
            {t(`types.${itemType}`, { defaultValue: itemType })}
          </button>
        ))}
      </div>

      <FormField id="tpl-body" label={t('templates.bodyLabel')}>
        <Textarea
          id="tpl-body"
          rows={8}
          value={body}
          onChange={(e) => setDraftBody(e.target.value)}
          placeholder={t('templates.bodyPlaceholder')}
          className="text-xs"
        />
      </FormField>

      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="secondary"
          disabled={!currentTemplate || resetMutation.isPending}
          onClick={() => resetMutation.mutate()}
        >
          <RotateCcw className="size-4" />
          {t('templates.reset')}
        </Button>
        <Button
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
        >
          <Save className="size-4" />
          {saveMutation.isPending ? t('templates.saving') : t('templates.save')}
        </Button>
      </div>
    </SettingsCard>
  )
}
