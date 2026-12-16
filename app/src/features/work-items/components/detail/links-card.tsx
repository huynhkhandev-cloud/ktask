import { WORK_ITEM_LINK_TYPES, type WorkItemDetailDto, type WorkItemLinkType } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../../../../shared/ui/button'
import { Badge } from '../../../../shared/ui/display'
import { Input, Select } from '../../../../shared/ui/form-controls'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { ICON_BUTTON } from '../../../../shared/ui/settings-styles'
import { useProjectContext } from '../../../projects'
import { workItemKeys, workItemsApi } from '../../api/work-items-api'
import { DETAIL_EMPTY, DETAIL_ROW, DETAIL_ROWS, useDetailFeedback } from './detail-shared'

export function LinksCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { project, workspaceId, hasPermission } = useProjectContext()
  const { done, fail } = useDetailFeedback()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [targetId, setTargetId] = useState('')
  const [linkType, setLinkType] = useState<WorkItemLinkType>('Blocks')
  const canWrite = hasPermission('WorkItemWrite')

  const query = useQuery({
    queryKey: workItemKeys.links(workspaceId, item.id),
    queryFn: () => workItemsApi.listLinks(item.id),
    enabled: Boolean(workspaceId),
  })
  const links = query.data ?? []

  const results = useQuery({
    queryKey: [workspaceId, 'work-items', 'search', search],
    queryFn: () => workItemsApi.search(search.trim(), 10),
    enabled: Boolean(workspaceId && search.trim().length >= 2),
  })
  const options = (results.data ?? []).filter((r) => r.id !== item.id)

  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: workItemKeys.links(workspaceId, item.id) })

  const add = useMutation({
    mutationFn: () => workItemsApi.addLink(item.id, { targetId, linkType }),
    onSuccess: () => {
      setTargetId('')
      setSearch('')
      done(t('detail.notices.linkAdded'))
      refresh()
    },
    onError: fail(t('detail.errors.addLink')),
  })

  const remove = useMutation({
    mutationFn: (linkId: string) => workItemsApi.deleteLink(item.id, linkId),
    onSuccess: refresh,
  })

  return (
    <SettingsCard icon={Link2} title={t('detail.links.heading', { count: links.length })}>
      {links.length === 0 ? (
        <p className={DETAIL_EMPTY}>{t('detail.links.empty')}</p>
      ) : (
        <ul className={DETAIL_ROWS}>
          {links.map((link) => {
            const isSource = link.sourceId === item.id
            return (
              <li key={link.id} className={DETAIL_ROW}>
                <span className="flex min-w-0 items-center gap-2">
                  <Badge tone="accent">{t(`linkTypes.${link.linkType}`, { defaultValue: link.linkType })}</Badge>
                  <Link
                    to={`/projects/${project.id}/work-items/${isSource ? link.targetId : link.sourceId}`}
                    className="truncate hover:text-accent hover:underline"
                  >
                    <span className="font-mono text-xs text-text-muted">
                      {isSource ? link.targetKey : link.sourceKey}
                    </span>{' '}
                    {isSource ? link.targetTitle : link.sourceTitle}
                  </Link>
                </span>
                {canWrite && (
                  <button
                    type="button"
                    aria-label={t('detail.links.removeAria')}
                    onClick={() => remove.mutate(link.id)}
                    className={`${ICON_BUTTON} hover:!text-red-600`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {canWrite && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (targetId) add.mutate()
          }}
          className="grid items-start gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
        >
          <Select
            aria-label={t('detail.links.typeAria')}
            value={linkType}
            onChange={(e) => setLinkType(e.target.value as WorkItemLinkType)}
          >
            {WORK_ITEM_LINK_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`linkTypes.${type}`, { defaultValue: type })}
              </option>
            ))}
          </Select>
          <div className="grid gap-1.5">
            <Input
              aria-label={t('detail.links.searchAria')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setTargetId('')
              }}
              placeholder={t('detail.links.searchPlaceholder')}
            />
            {options.length > 0 && !targetId && (
              <div className="max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface">
                {options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setTargetId(option.id)
                      setSearch(`${option.key} · ${option.title}`)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-surface-muted"
                  >
                    <span className="font-mono text-text-muted">{option.key}</span>
                    <span className="truncate">{option.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button type="submit" disabled={!targetId || add.isPending}>
            {t('detail.links.submit')}
          </Button>
        </form>
      )}
    </SettingsCard>
  )
}
