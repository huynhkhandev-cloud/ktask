import type { WorkItemDetailDto } from '@ktask/contracts'
import { RotateCcw } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { useFormatters } from '../../../../shared/lib/i18n/use-formatters'
import { Badge } from '../../../../shared/ui/display'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { DETAIL_ROW, DETAIL_ROWS } from './detail-shared'

export function ReopenCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { formatDateTime } = useFormatters()

  return (
    <SettingsCard
      icon={RotateCcw}
      title={t('detail.reopenHistory.heading', { count: item.reopenHistory.length })}
    >
      <ul className={DETAIL_ROWS}>
        {item.reopenHistory.map((event) => (
          <li key={event.id} className={`${DETAIL_ROW} flex-wrap !text-xs`}>
            <span>
              <Trans
                t={t}
                i18nKey="detail.reopenHistory.entry"
                values={{
                  actor: event.reopenedByDisplayName,
                  from: event.fromStatusName,
                  to: event.toStatusName,
                }}
                components={{
                  actor: <strong />,
                  from: <Badge>{null}</Badge>,
                  to: <Badge>{null}</Badge>,
                }}
              />
            </span>
            <span className="text-text-muted tabular-nums">{formatDateTime(event.reopenedAt)}</span>
          </li>
        ))}
      </ul>
    </SettingsCard>
  )
}
