import type { WorkItemDetailDto } from '@ktask/contracts'
import { useMutation } from '@tanstack/react-query'
import { Archive, ArrowLeft, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../../shared/ui/button'
import { Avatar, Badge } from '../../../../shared/ui/display'
import { useConfirmDelete } from '../../../../shared/ui/use-confirm-delete'
import { useProjectContext } from '../../../projects'
import { workItemsApi } from '../../api/work-items-api'
import { ReopenBadge, WorkItemPriorityBadge, WorkItemTypeBadge } from '../work-item-badges'
import { useDetailFeedback } from './detail-shared'
import { useItemMutations } from './use-item-mutations'

/** Breadcrumb, inline title and the one-glance state of the item. */
export function DetailHeader({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { project, statuses, members, hasPermission } = useProjectContext()
  const { invalidate, done, fail } = useDetailFeedback()
  const { update, move } = useItemMutations(item)
  const navigate = useNavigate()
  const [askDelete, confirmDialog] = useConfirmDelete()
  const [draft, setDraft] = useState<string | null>(null)
  const canWrite = hasPermission('WorkItemWrite')
  const assignee = members.find((m) => m.userId === item.assigneeId)

  const archive = useMutation({
    mutationFn: () =>
      item.isArchived ? workItemsApi.unarchive(item.id) : workItemsApi.archive(item.id),
    onSuccess: () => {
      done(t(item.isArchived ? 'detail.notices.restored' : 'detail.notices.archived'))
      invalidate()
    },
    onError: fail(t('detail.errors.archive')),
  })

  const remove = useMutation({
    mutationFn: () => workItemsApi.delete(item.id),
    onSuccess: () => {
      invalidate()
      void navigate(`/projects/${project.id}/board`, { replace: true })
    },
    onError: fail(t('detail.errors.delete')),
  })

  function saveTitle() {
    const next = draft?.trim()
    if (!next || next === item.title) {
      setDraft(null)
      return
    }
    update.mutate({ title: next }, { onSuccess: () => setDraft(null) })
  }

  return (
    <header className="grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex min-w-0 flex-wrap items-center gap-2">
          <Link
            to={`/projects/${project.id}/board`}
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-xs font-bold text-text-muted hover:text-accent"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {project.key}
          </Link>
          <span className="font-mono text-xs font-bold text-text-muted">{item.key}</span>
          <WorkItemTypeBadge type={item.type} />
          <ReopenBadge count={item.reopenCount} />
          {item.isArchived && <Badge>{t('detail.archivedBadge')}</Badge>}
        </nav>

        <div className="flex gap-2">
          {canWrite && (
            <Button variant="ghost" size="sm" disabled={archive.isPending} onClick={() => archive.mutate()}>
              <Archive className="size-3.5" />
              {item.isArchived ? t('actions.unarchive') : t('actions.archive')}
            </Button>
          )}
          {hasPermission('WorkItemDelete') && (
            <Button
              variant="danger"
              size="sm"
              disabled={remove.isPending}
              onClick={() => askDelete(item.key, () => remove.mutate())}
            >
              <Trash2 className="size-3.5" />
              {t('actions.delete')}
            </Button>
          )}
        </div>
      </div>

      <input
        id="wi-edit-title"
        aria-label={t('fields.title')}
        value={draft ?? item.title}
        disabled={!canWrite}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={saveTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="-mx-2 min-w-0 rounded-xl border border-transparent bg-transparent px-2 py-1 font-display text-xl font-extrabold tracking-tight text-text hover:border-line focus:border-accent focus:outline-none disabled:hover:border-transparent sm:text-2xl"
      />

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('fields.status')}
          value={item.statusId}
          disabled={!canWrite || move.isPending}
          onChange={(e) => move.mutate(e.target.value)}
          className="rounded-full border border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-extrabold text-accent focus:outline-2 focus:outline-accent disabled:opacity-60"
        >
          {statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <WorkItemPriorityBadge priority={item.priority} />
        <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
          {assignee && (
            <Avatar id={assignee.userId} name={assignee.displayName} src={assignee.avatarUrl} size="sm" />
          )}
          {assignee?.displayName ?? t('fields.unassigned')}
        </span>
      </div>
      {confirmDialog}
    </header>
  )
}
