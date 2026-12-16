import {
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_TYPES,
  type WorkItemDetailDto,
  type WorkItemPriority,
  type WorkItemSummaryDto,
  type WorkItemType,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { DateInput } from '../../../shared/ui/date-input'
import { workItemKeys, workItemsApi } from '../api/work-items-api'

const ALLOWED_PARENT_TYPES: Record<WorkItemType, string[]> = {
  Epic: [],
  Story: ['Epic'],
  Task: ['Epic', 'Story'],
  Bug: ['Epic', 'Story'],
}

export interface WorkItemFormDialogProps {
  open: boolean
  onClose: () => void
  defaultType?: WorkItemType
  defaultStatusId?: string
  defaultParentId?: string | null
  availableParents?: WorkItemSummaryDto[]
  onCreated?: (item: WorkItemDetailDto) => void
}

export function WorkItemFormDialog(props: WorkItemFormDialogProps) {
  const { t } = useTranslation('workItems')
  const { project } = useProjectContext()
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={t('form.title')}
      description={t('form.projectSubtitle', {
        key: project.key,
        name: project.name,
      })}
      maxWidth="2xl"
    >
      {props.open && <WorkItemFormContent {...props} />}
    </Dialog>
  )
}

function WorkItemFormContent({
  onClose,
  defaultType = 'Task',
  defaultStatusId,
  defaultParentId = null,
  availableParents = [],
  onCreated,
}: WorkItemFormDialogProps) {
  const { t, i18n } = useTranslation('workItems')
  const { project, statuses, members, labels, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()

  const [type, setType] = useState<WorkItemType>(defaultType)
  const [title, setTitle] = useState('')
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null)
  const [statusId, setStatusId] = useState(defaultStatusId ?? statuses[0]?.id ?? '')
  const [priority, setPriority] = useState<WorkItemPriority>('Medium')
  const [storyPoints, setStoryPoints] = useState('')
  const [estimateHours, setEstimateHours] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [reporterId, setReporterId] = useState('')
  const [inheritReporter, setInheritReporter] = useState(Boolean(defaultParentId))
  const [parentId, setParentId] = useState(defaultParentId ?? '')
  const [dueDate, setDueDate] = useState('')
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const templatesQuery = useQuery({
    queryKey: workItemKeys.templates(workspaceId, project.id),
    queryFn: () => workItemsApi.listTemplates(project.id),
    enabled: Boolean(workspaceId),
  })

  const templateBody =
    (templatesQuery.data ?? []).find((t) => t.type === type)?.body ?? ''
  const description = descriptionDraft ?? templateBody

  const eligibleParents = useMemo(() => {
    const allowed = ALLOWED_PARENT_TYPES[type]
    if (allowed.length === 0) return []
    return availableParents.filter((p) => allowed.includes(p.type))
  }, [availableParents, type])

  const createMutation = useMutation({
    mutationFn: () =>
      workItemsApi.create({
        projectId: project.id,
        type,
        title: title.trim(),
        description: description.trim() || null,
        statusId: statusId || undefined,
        priority,
        storyPoints: storyPoints !== '' ? Number(storyPoints) : null,
        estimateHours: estimateHours !== '' ? Number(estimateHours) : null,
        assigneeId: assigneeId || null,
        reporterId: inheritReporter ? null : reporterId || null,
        inheritReporter: parentId ? inheritReporter : false,
        parentId: parentId || null,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00Z`).toISOString() : null,
        labelIds: selectedLabelIds,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
      onClose()
      onCreated?.(created)
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('form.createError'),
      ),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError(t('form.titleRequired'))
      return
    }
    createMutation.mutate()
  }

  function toggleLabel(id: string) {
    setSelectedLabelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      {error && <Banner tone="error">{error}</Banner>}

      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <FormField id="wi-type" label={t('fields.type')}>
          <Select
            id="wi-type"
            value={type}
            onChange={(e) => {
              const nextType = e.target.value as WorkItemType
              setType(nextType)
              if (nextType === 'Epic') setParentId('')
            }}
          >
            {WORK_ITEM_TYPES.map((itemType) => (
              <option key={itemType} value={itemType}>
                {t(`types.${itemType}`, { defaultValue: itemType })}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="wi-title" label={t('fields.title')}>
          <Input
            id="wi-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('form.titlePlaceholder')}
            required
          />
        </FormField>
      </div>

      <FormField
        id="wi-desc"
        label={t('fields.description')}
        hint={
          project.definitionOfDone
            ? t('form.definitionOfDoneHint', { dod: project.definitionOfDone })
            : undefined
        }
      >
        <Textarea
          id="wi-desc"
          rows={5}
          value={description}
          onChange={(e) => setDescriptionDraft(e.target.value)}
          placeholder={t('form.descriptionPlaceholder')}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="wi-status" label={t('fields.status')}>
          <Select
            id="wi-status"
            value={statusId}
            onChange={(e) => setStatusId(e.target.value)}
          >
            {statuses.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="wi-priority" label={t('fields.priority')}>
          <Select
            id="wi-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as WorkItemPriority)}
          >
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`, { defaultValue: p })}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="wi-assignee" label={t('fields.assignee')}>
          <Select
            id="wi-assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">{t('fields.unassigned')}</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {project.settings.storyPoints && (
          <FormField id="wi-sp" label={t('fields.storyPoints')}>
            <Input
              id="wi-sp"
              type="number"
              min={0}
              max={200}
              step="0.5"
              value={storyPoints}
              onChange={(e) => setStoryPoints(e.target.value)}
              placeholder={t('form.storyPointsPlaceholder')}
            />
          </FormField>
        )}
        <FormField id="wi-est" label={t('fields.estimateShort')}>
          <Input
            id="wi-est"
            type="number"
            min={0}
            step="0.5"
            value={estimateHours}
            onChange={(e) => setEstimateHours(e.target.value)}
            placeholder={t('form.estimatePlaceholder')}
          />
        </FormField>
        <FormField id="wi-due" label={t('fields.dueDate')}>
          <DateInput
            id="wi-due"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </FormField>
        <FormField id="wi-parent" label={t('fields.parent')}>
          <Select
            id="wi-parent"
            value={parentId}
            disabled={eligibleParents.length === 0}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">{t('fields.none')}</option>
            {eligibleParents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.key} · {p.title.slice(0, 32)}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="wi-reporter" label={t('fields.reporter')}>
          <Select
            id="wi-reporter"
            value={reporterId}
            disabled={Boolean(parentId && inheritReporter)}
            onChange={(e) => setReporterId(e.target.value)}
          >
            <option value="">{t('form.currentUser')}</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </Select>
        </FormField>
        {parentId && (
          <label className="mt-5 flex items-center gap-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={inheritReporter}
              onChange={(e) => setInheritReporter(e.target.checked)}
            />
            {t('form.inheritReporter')}
          </label>
        )}
      </div>

      {labels.length > 0 && (
        <div className="grid gap-1.5">
          <span className="text-xs font-medium tracking-wide text-text uppercase">
            {t('fields.labels')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {labels.map((label) => {
              const active = selectedLabelIds.includes(label.id)
              return (
                <button
                  key={label.id}
                  type="button"
                  onClick={() => toggleLabel(label.id)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-text-muted hover:border-accent'
                  }`}
                >
                  <span
                    className="size-2"
                    style={{ backgroundColor: label.color }}
                  />
                  {label.name}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onClose}>
          {t('actions.cancel')}
        </Button>
        <Button type="submit" disabled={createMutation.isPending}>
          {createMutation.isPending ? t('form.creating') : t('form.submit')}
        </Button>
      </div>
    </form>
  )
}
