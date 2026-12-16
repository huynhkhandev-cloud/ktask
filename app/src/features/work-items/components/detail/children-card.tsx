import type { WorkItemDetailDto } from '@ktask/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ListTree, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../../../../shared/ui/button'
import { Badge } from '../../../../shared/ui/display'
import { Input } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { useProjectContext } from '../../../projects'
import { workItemKeys, workItemsApi } from '../../api/work-items-api'
import { WorkItemTypeBadge } from '../work-item-badges'
import { DETAIL_EMPTY, DETAIL_ROW, DETAIL_ROWS, useDetailFeedback } from './detail-shared'

export function ChildrenCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { project, statuses, workspaceId, hasPermission } = useProjectContext()
  const { invalidate, done, fail } = useDetailFeedback()
  const [title, setTitle] = useState('')

  const query = useQuery({
    queryKey: workItemKeys.children(workspaceId, item.id),
    queryFn: () => workItemsApi.listByProject(project.id, { parentId: item.id, pageSize: 100 }),
    enabled: Boolean(workspaceId),
  })
  const children = query.data?.items ?? []

  const add = useMutation({
    mutationFn: () =>
      workItemsApi.batchCreateChildren(item.id, {
        items: [{ title: title.trim(), priority: 'Medium' }],
      }),
    onSuccess: () => {
      setTitle('')
      done(t('detail.notices.childAdded'))
      invalidate()
    },
    onError: fail(t('detail.errors.addChild')),
  })

  return (
    <SettingsCard icon={ListTree} title={t('detail.children.heading', { count: children.length })}>
      {children.length === 0 ? (
        <p className={DETAIL_EMPTY}>{t('detail.children.empty')}</p>
      ) : (
        <ul className={DETAIL_ROWS}>
          {children.map((child) => (
            <li key={child.id}>
              <Link
                to={`/projects/${project.id}/work-items/${child.id}`}
                className={`${DETAIL_ROW} hover:bg-surface-muted`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-xs text-text-muted">{child.key}</span>
                  <WorkItemTypeBadge type={child.type} />
                  <span className="truncate font-medium">{child.title}</span>
                </span>
                <Badge>{statuses.find((s) => s.id === child.statusId)?.name ?? t('fields.status')}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hasPermission('WorkItemWrite') && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (title.trim()) add.mutate()
          }}
          className="flex gap-2"
        >
          <Input
            aria-label={t('detail.children.inputAria')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('detail.children.inputPlaceholder', {
              type: t(item.type === 'Epic' ? 'types.Story' : 'types.Task'),
            })}
          />
          <Button type="submit" size="sm" disabled={!title.trim() || add.isPending}>
            <Plus className="size-4" />
            {t('actions.add')}
          </Button>
        </form>
      )}
    </SettingsCard>
  )
}
