import type { WorkItemDetailDto } from '@ktask/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Clock, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../../shared/ui/button'
import { Avatar } from '../../../../shared/ui/display'
import { Input } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { ICON_BUTTON } from '../../../../shared/ui/settings-styles'
import { useProjectContext } from '../../../projects'
import { workItemKeys, workItemsApi } from '../../api/work-items-api'
import { DETAIL_EMPTY, DETAIL_ROW, DETAIL_ROWS, useDetailFeedback } from './detail-shared'

export function TimeCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { formatDate } = useFormatters()
  const { workspaceId, hasPermission } = useProjectContext()
  const { invalidate, done, fail } = useDetailFeedback()
  const [hours, setHours] = useState('')
  const [note, setNote] = useState('')
  const canWrite = hasPermission('WorkItemWrite')

  const query = useQuery({
    queryKey: workItemKeys.timeLogs(workspaceId, item.id),
    queryFn: () => workItemsApi.listTimeLogs(item.id),
    enabled: Boolean(workspaceId),
  })
  const logs = query.data ?? []

  const create = useMutation({
    mutationFn: () =>
      workItemsApi.createTimeLog(item.id, {
        hours: Number(hours),
        description: note.trim() || null,
      }),
    onSuccess: () => {
      setHours('')
      setNote('')
      done(t('detail.notices.timeLogged'))
      invalidate()
    },
    onError: fail(t('detail.errors.logTime')),
  })

  const remove = useMutation({
    mutationFn: (logId: string) => workItemsApi.deleteTimeLog(item.id, logId),
    onSuccess: invalidate,
  })

  const estimate = item.estimateHours
  const used = estimate ? Math.min(100, (item.spentHours / estimate) * 100) : 0
  const over = estimate !== null && item.spentHours > estimate

  return (
    <SettingsCard
      icon={Clock}
      title={t('detail.timeLogs.heading')}
      description={
        estimate !== null
          ? t('detail.timeLogs.spentWithEstimate', { spent: item.spentHours, estimate })
          : t('detail.timeLogs.spentSummary', { spent: item.spentHours })
      }
    >
      {Boolean(estimate) && (
        <div className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
          <div
            className={`h-full rounded-full ${over ? 'bg-red-600' : 'bg-accent'}`}
            style={{ width: `${used}%` }}
          />
        </div>
      )}

      {canWrite && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (Number(hours) > 0) create.mutate()
          }}
          className="grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
        >
          <Input
            type="number"
            step="0.25"
            min="0.25"
            max="1000"
            required
            aria-label={t('detail.timeLogs.hoursLabel')}
            placeholder={t('detail.timeLogs.hoursPlaceholder')}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <Input
            aria-label={t('detail.timeLogs.noteAria')}
            placeholder={t('detail.timeLogs.notePlaceholder')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" disabled={create.isPending}>
            {t('detail.timeLogs.submit')}
          </Button>
        </form>
      )}

      {logs.length === 0 ? (
        <p className={DETAIL_EMPTY}>{t('detail.timeLogs.empty')}</p>
      ) : (
        <ul className={DETAIL_ROWS}>
          {logs.map((log) => (
            <li key={log.id} className={DETAIL_ROW}>
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar id={log.userId} name={log.userDisplayName} src={log.userAvatarUrl} size="sm" />
                <span className="min-w-0 text-xs">
                  <span className="block font-bold">
                    {log.userDisplayName} ·{' '}
                    <span className="font-mono">{t('detail.timeLogs.hoursValue', { hours: log.hours })}</span>
                  </span>
                  {log.description && <span className="block text-text-muted">{log.description}</span>}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-text-muted tabular-nums">{formatDate(log.loggedAt)}</span>
                {canWrite && (
                  <button
                    type="button"
                    aria-label={t('detail.timeLogs.deleteAria')}
                    onClick={() => remove.mutate(log.id)}
                    className={`${ICON_BUTTON} hover:!text-red-600`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SettingsCard>
  )
}
