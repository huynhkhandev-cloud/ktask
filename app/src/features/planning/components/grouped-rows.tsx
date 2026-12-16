import type { WorkItemSummaryDto } from '@ktask/contracts'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { type GroupMode, groupItems } from '../lib/grouping'
import { GroupHeader } from './group-header'

/** One collapsible group of rows. Collapsed state is local and resets on reload. */
function GroupBlock({
  group,
  children,
}: {
  group: Parameters<typeof GroupHeader>[0]['group']
  children: ReactNode
}) {
  const { t } = useTranslation('planning')
  const [isOpen, setOpen] = useState(true)
  return (
    <section className="grid gap-1.5 rounded-2xl bg-surface/60 p-1.5">
      <GroupHeader group={group} isOpen={isOpen} onToggle={() => setOpen(!isOpen)} />
      {isOpen &&
        (group.items.length === 0 ? (
          <p className="py-2 text-center text-xs font-medium text-text-muted">{t('group.empty')}</p>
        ) : (
          children
        ))}
    </section>
  )
}

/**
 * Splits `rows` into groups and renders each with `renderList`.
 * With no grouping it renders the list as is.
 */
export function GroupedRows({
  rows,
  mode,
  allItems,
  renderList,
  empty,
}: {
  rows: WorkItemSummaryDto[]
  mode: GroupMode
  allItems: readonly WorkItemSummaryDto[]
  renderList: (rows: WorkItemSummaryDto[]) => ReactNode
  empty: ReactNode
}) {
  const { t } = useTranslation('planning')
  const { statuses, members } = useProjectContext()
  const groups = useMemo(
    () =>
      groupItems(rows, mode, {
        allItems,
        statuses,
        members,
        typeLabel: (type) => t(`workItemTypes.${type}`, { defaultValue: type }),
        priorityLabel: (priority) => t(`priorities.${priority}`, { defaultValue: priority }),
      }),
    [rows, mode, allItems, statuses, members, t],
  )

  if (mode === 'none') return rows.length === 0 ? empty : renderList(rows)
  if (groups.length === 0) return empty
  return (
    <div className="grid gap-2">
      {groups.map((group) => (
        <GroupBlock key={group.key} group={group}>
          {renderList(group.items)}
        </GroupBlock>
      ))}
    </div>
  )
}
