import { WORK_ITEM_PRIORITIES, type WorkItemDetailDto, type WorkItemPriority } from '@ktask/contracts'
import { useMutation } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../../shared/lib/i18n/use-formatters'
import { DateInput } from '../../../../shared/ui/date-input'
import { Input, Select } from '../../../../shared/ui/form-controls'
import { useProjectContext } from '../../../projects'
import { workItemsApi } from '../../api/work-items-api'
import { useDetailFeedback } from './detail-shared'
import { useItemMutations } from './use-item-mutations'

const CARD = 'grid gap-3 rounded-2xl border border-line bg-surface p-4'
const HEADING = 'text-sm font-extrabold'

function Property({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
      <label htmlFor={id} className="text-xs font-bold text-text-muted">
        {label}
      </label>
      <div className="grid min-w-0 gap-1">
        {children}
        {hint && <p className="text-[11px] text-text-muted">{hint}</p>}
      </div>
    </div>
  )
}

const toNumber = (value: string): number | null => (value === '' ? null : Number(value))

export function PropertiesCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { formatDate } = useFormatters()
  const { project, statuses, members, labels, hasPermission } = useProjectContext()
  const { invalidate, fail } = useDetailFeedback()
  const { update } = useItemMutations(item)
  const canWrite = hasPermission('WorkItemWrite')
  const category = statuses.find((s) => s.id === item.statusId)?.category

  const setLabels = useMutation({
    mutationFn: (labelIds: string[]) => workItemsApi.setLabels(item.id, { labelIds }),
    onSuccess: invalidate,
    onError: fail(t('detail.errors.labels')),
  })

  function toggleLabel(labelId: string) {
    setLabels.mutate(
      item.labelIds.includes(labelId)
        ? item.labelIds.filter((id) => id !== labelId)
        : [...item.labelIds, labelId],
    )
  }

  const memberOptions = members.map((m) => (
    <option key={m.userId} value={m.userId}>
      {m.displayName}
    </option>
  ))

  return (
    <>
      <section className={CARD}>
        <h2 className={HEADING}>{t('detail.properties')}</h2>
        <Property id="meta-priority" label={t('fields.priority')}>
          <Select
            id="meta-priority"
            value={item.priority}
            disabled={!canWrite}
            onChange={(e) => update.mutate({ priority: e.target.value as WorkItemPriority })}
          >
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`, { defaultValue: p })}
              </option>
            ))}
          </Select>
        </Property>
        <Property id="meta-assignee" label={t('fields.assignee')}>
          <Select
            id="meta-assignee"
            value={item.assigneeId ?? ''}
            disabled={!canWrite}
            onChange={(e) => update.mutate({ assigneeId: e.target.value || null })}
          >
            <option value="">{t('fields.unassigned')}</option>
            {memberOptions}
          </Select>
        </Property>
        <Property
          id="meta-reporter"
          label={t('fields.reporter')}
          hint={
            item.reporterInherited && item.reporterInheritedFromKey
              ? t('detail.inheritedFrom', { key: item.reporterInheritedFromKey })
              : undefined
          }
        >
          <Select
            id="meta-reporter"
            value={item.effectiveReporterId ?? ''}
            disabled={!canWrite || item.reporterInherits}
            onChange={(e) =>
              update.mutate({ reporterId: e.target.value || null, inheritReporter: false })
            }
          >
            <option value="">{t('fields.none')}</option>
            {memberOptions}
          </Select>
          {item.parentId && canWrite && (
            <label className="flex items-center gap-2 text-[11px] text-text-muted">
              <input
                type="checkbox"
                checked={item.reporterInherits}
                onChange={(e) => update.mutate({ inheritReporter: e.target.checked })}
              />
              {t('detail.inheritFromParent')}
            </label>
          )}
        </Property>
        {project.settings.storyPoints && (
          <Property id="meta-sp" label={t('fields.storyPoints')}>
            <Input
              key={item.storyPoints ?? 'none'}
              id="meta-sp"
              type="number"
              min={0}
              max={200}
              step="0.5"
              defaultValue={item.storyPoints ?? ''}
              disabled={!canWrite}
              onBlur={(e) => {
                const next = toNumber(e.target.value)
                if (next !== item.storyPoints) update.mutate({ storyPoints: next })
              }}
            />
          </Property>
        )}
        <Property id="meta-est" label={t('fields.estimateHours')}>
          <Input
            key={item.estimateHours ?? 'none'}
            id="meta-est"
            type="number"
            min={0}
            step="0.5"
            defaultValue={item.estimateHours ?? ''}
            disabled={!canWrite}
            onBlur={(e) => {
              const next = toNumber(e.target.value)
              if (next !== item.estimateHours) update.mutate({ estimateHours: next })
            }}
          />
        </Property>
        <Property id="meta-due" label={t('fields.dueDate')}>
          <DateInput
            id="meta-due"
            value={item.dueDate ? item.dueDate.slice(0, 10) : ''}
            disabled={!canWrite}
            onChange={(e) =>
              update.mutate({
                dueDate: e.target.value
                  ? new Date(`${e.target.value}T00:00:00Z`).toISOString()
                  : null,
              })
            }
          />
        </Property>
        <div className="grid gap-0.5 border-t border-line pt-3 text-[11px] text-text-muted">
          <p>
            {t('detail.meta.category', {
              category: category ? t(`statusCategories.${category}`, { defaultValue: category }) : '—',
            })}
          </p>
          <p>{t('detail.meta.created', { date: formatDate(item.createdAt) })}</p>
          <p>{t('detail.meta.updated', { date: formatDate(item.updatedAt) })}</p>
        </div>
      </section>

      <section className={CARD}>
        <h2 className={HEADING}>{t('fields.labels')}</h2>
        {labels.length === 0 ? (
          <p className="text-xs text-text-muted">{t('detail.noLabels')}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {labels.map((label) => {
              const active = item.labelIds.includes(label.id)
              return (
                <button
                  key={label.id}
                  type="button"
                  aria-pressed={active}
                  disabled={!canWrite}
                  onClick={() => toggleLabel(label.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line text-text-muted hover:border-accent'
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: label.color }} />
                  {label.name}
                </button>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
