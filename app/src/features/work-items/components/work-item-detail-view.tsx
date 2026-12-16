import {
  WORK_ITEM_LINK_TYPES,
  WORK_ITEM_PRIORITIES,
  type WorkItemLinkType,
  type WorkItemPriority,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArrowLeft,
  Clock,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { pushToast } from '../../../shared/lib/toast-store'
import { Button } from '../../../shared/ui/button'
import { Avatar, Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { MarkdownView } from '../../../shared/ui/markdown-view'
import { workItemKeys, workItemsApi } from '../api/work-items-api'
import {
  ReopenBadge,
  WorkItemPriorityBadge,
  WorkItemTypeBadge,
} from './work-item-badges'

export function WorkItemDetailView() {
  const { formatDate, formatDateTime } = useFormatters()
  const { workItemId } = useParams<{ workItemId: string }>()
  const { project, statuses, members, labels, hasPermission, workspaceId } =
    useProjectContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const canWrite = hasPermission('WorkItemWrite')
  const canDelete = hasPermission('WorkItemDelete')

  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )
  const [draftTitle, setDraftTitle] = useState<string | null>(null)
  const [draftDescription, setDraftDescription] = useState<string | null>(null)
  const [previewDesc, setPreviewDesc] = useState(false)
  const [childTitle, setChildTitle] = useState('')
  const [linkSearch, setLinkSearch] = useState('')
  const [linkTargetId, setLinkTargetId] = useState('')
  const [linkType, setLinkType] = useState<WorkItemLinkType>('Blocks')
  const [logHours, setLogHours] = useState('')
  const [logNote, setLogNote] = useState('')

  const itemQuery = useQuery({
    queryKey: workItemKeys.detail(workspaceId, workItemId ?? ''),
    queryFn: () => workItemsApi.get(workItemId!),
    enabled: Boolean(workspaceId && workItemId),
  })

  const childrenQuery = useQuery({
    queryKey: workItemKeys.children(workspaceId, workItemId ?? ''),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { parentId: workItemId, pageSize: 100 }),
    enabled: Boolean(workspaceId && workItemId),
  })

  const linksQuery = useQuery({
    queryKey: workItemKeys.links(workspaceId, workItemId ?? ''),
    queryFn: () => workItemsApi.listLinks(workItemId!),
    enabled: Boolean(workspaceId && workItemId),
  })

  const timeLogsQuery = useQuery({
    queryKey: workItemKeys.timeLogs(workspaceId, workItemId ?? ''),
    queryFn: () => workItemsApi.listTimeLogs(workItemId!),
    enabled: Boolean(workspaceId && workItemId),
  })

  const searchQuery = useQuery({
    queryKey: [workspaceId, 'work-items', 'search', linkSearch],
    queryFn: () => workItemsApi.search(linkSearch.trim(), 10),
    enabled: Boolean(workspaceId && linkSearch.trim().length >= 2),
  })

  const item = itemQuery.data
  const title = draftTitle ?? item?.title ?? ''
  const description = draftDescription ?? item?.description ?? ''

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
  }

  const updateMutation = useMutation({
    mutationFn: (body: Parameters<typeof workItemsApi.update>[1]) =>
      workItemsApi.update(item!.id, body),
    onSuccess: () => {
      setDraftTitle(null)
      setDraftDescription(null)
      setNotice({ tone: 'success', text: 'Work item updated.' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to update work item.',
      }),
  })

  const moveMutation = useMutation({
    mutationFn: (statusId: string) =>
      workItemsApi.move(item!.id, { statusId, order: item!.order }),
    onSuccess: invalidate,
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to change status.',
      }),
  })

  const labelsMutation = useMutation({
    mutationFn: (labelIds: string[]) =>
      workItemsApi.setLabels(item!.id, { labelIds }),
    onSuccess: invalidate,
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to update labels.',
      }),
  })

  const archiveMutation = useMutation({
    mutationFn: () =>
      item!.isArchived
        ? workItemsApi.unarchive(item!.id)
        : workItemsApi.archive(item!.id),
    onSuccess: () => {
      setNotice({
        tone: 'success',
        text: item!.isArchived ? 'Work item restored.' : 'Work item archived.',
      })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Archive action failed.',
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: () => workItemsApi.delete(item!.id),
    onSuccess: () => {
      invalidate()
      void navigate(`/projects/${project.id}/board`, { replace: true })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Delete failed.',
      }),
  })

  const addChildMutation = useMutation({
    mutationFn: () =>
      workItemsApi.batchCreateChildren(item!.id, {
        items: [{ title: childTitle.trim(), priority: 'Medium' }],
      }),
    onSuccess: () => {
      setChildTitle('')
      setNotice({ tone: 'success', text: 'Child item added.' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to add child item.',
      }),
  })

  const addLinkMutation = useMutation({
    mutationFn: () =>
      workItemsApi.addLink(item!.id, {
        targetId: linkTargetId,
        linkType,
      }),
    onSuccess: () => {
      setLinkTargetId('')
      setLinkSearch('')
      setNotice({ tone: 'success', text: 'Dependency link added.' })
      void queryClient.invalidateQueries({
        queryKey: workItemKeys.links(workspaceId, item!.id),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to add link.',
      }),
  })

  const removeLinkMutation = useMutation({
    mutationFn: (linkId: string) => workItemsApi.deleteLink(item!.id, linkId),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: workItemKeys.links(workspaceId, item!.id),
      }),
  })

  const createTimeLogMutation = useMutation({
    mutationFn: () =>
      workItemsApi.createTimeLog(item!.id, {
        hours: Number(logHours),
        description: logNote.trim() || null,
      }),
    onSuccess: () => {
      setLogHours('')
      setLogNote('')
      setNotice({ tone: 'success', text: 'Time logged.' })
      pushToast({ tone: 'success', title: 'Time logged' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to log time.',
      }),
  })

  const deleteTimeLogMutation = useMutation({
    mutationFn: (logId: string) => workItemsApi.deleteTimeLog(item!.id, logId),
    onSuccess: invalidate,
  })

  const statusMap = useMemo(
    () => new Map(statuses.map((s) => [s.id, s])),
    [statuses],
  )

  if (itemQuery.isPending) {
    return <p className="text-sm text-text-muted">Loading work item…</p>
  }

  if (itemQuery.isError || !item) {
    return (
      <div className="grid gap-4">
        <Banner tone="error">Work item not found.</Banner>
        <Link
          to={`/projects/${project.id}/board`}
          className="inline-flex items-center gap-2 text-sm text-accent hover:underline"
        >
          <ArrowLeft className="size-4" />
          Back to board
        </Link>
      </div>
    )
  }

  const canHaveChildren = item.type === 'Epic' || item.type === 'Story'
  const currentStatus = statusMap.get(item.statusId)

  function toggleLabel(labelId: string) {
    if (!canWrite || !item) return
    const exists = item.labelIds.includes(labelId)
    const next = exists
      ? item.labelIds.filter((id) => id !== labelId)
      : [...item.labelIds, labelId]
    labelsMutation.mutate(next)
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/projects/${project.id}/board`}
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-accent"
          >
            <ArrowLeft className="size-3.5" />
            {project.key}
          </Link>
          <span className="text-text-muted">/</span>
          <span className="font-mono text-sm font-semibold">{item.key}</span>
          <WorkItemTypeBadge type={item.type} />
          <WorkItemPriorityBadge priority={item.priority} />
          <ReopenBadge count={item.reopenCount} />
          {item.isArchived && <Badge>Archived</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <Button
              variant="secondary"
              size="sm"
              disabled={archiveMutation.isPending}
              onClick={() => archiveMutation.mutate()}
            >
              <Archive className="size-3.5" />
              {item.isArchived ? 'Unarchive' : 'Archive'}
            </Button>
          )}
          {canDelete && (
            <Button
              variant="danger"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        {/* Main content column */}
        <div className="grid gap-6">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              if (!canWrite || !title.trim()) return
              updateMutation.mutate({
                title: title.trim(),
                description: description.trim() || null,
              })
            }}
            className="grid gap-4 border border-line bg-surface p-5"
          >
            <FormField id="wi-edit-title" label="Title">
              <Input
                id="wi-edit-title"
                value={title}
                disabled={!canWrite}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="font-display text-lg font-semibold"
              />
            </FormField>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="wi-edit-desc"
                  className="text-xs font-semibold tracking-wider uppercase text-text-muted"
                >
                  Description
                </label>
                {canWrite && (
                  <div className="flex gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewDesc(false)}
                      className={`border px-2 py-0.5 ${!previewDesc ? 'border-accent text-accent' : 'border-line text-text-muted'}`}
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDesc(true)}
                      className={`border px-2 py-0.5 ${previewDesc ? 'border-accent text-accent' : 'border-line text-text-muted'}`}
                    >
                      Preview
                    </button>
                  </div>
                )}
              </div>
              {!canWrite || previewDesc ? (
                <div className="min-h-24 border border-line bg-surface-muted/20 p-3">
                  <MarkdownView
                    content={description}
                    emptyText="No description yet."
                  />
                </div>
              ) : (
                <Textarea
                  id="wi-edit-desc"
                  rows={6}
                  value={description}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Add context, specs, or acceptance criteria…"
                />
              )}
            </div>

            {canWrite && (
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                  Save text
                </Button>
              </div>
            )}
          </form>

          {/* Children */}
          {canHaveChildren && (
            <section className="grid gap-4 border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">
                  Child items ({childrenQuery.data?.items.length ?? 0})
                </h2>
              </div>

              {(childrenQuery.data?.items ?? []).length === 0 ? (
                <p className="text-sm text-text-muted">No child items yet.</p>
              ) : (
                <div className="divide-y divide-line border border-line">
                  {(childrenQuery.data?.items ?? []).map((child) => {
                    const st = statusMap.get(child.statusId)
                    return (
                      <Link
                        key={child.id}
                        to={`/projects/${project.id}/work-items/${child.id}`}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-surface-muted/50"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-xs text-text-muted">
                            {child.key}
                          </span>
                          <WorkItemTypeBadge type={child.type} />
                          <span className="truncate font-medium">{child.title}</span>
                        </div>
                        <Badge>{st?.name ?? 'Status'}</Badge>
                      </Link>
                    )
                  })}
                </div>
              )}

              {canWrite && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!childTitle.trim()) return
                    addChildMutation.mutate()
                  }}
                  className="flex gap-2"
                >
                  <Input
                    aria-label="New child title"
                    value={childTitle}
                    onChange={(e) => setChildTitle(e.target.value)}
                    placeholder={`Add ${item.type === 'Epic' ? 'Story' : 'Task'} title…`}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!childTitle.trim() || addChildMutation.isPending}
                  >
                    <Plus className="size-4" />
                    Add
                  </Button>
                </form>
              )}
            </section>
          )}

          {/* Links / Dependencies */}
          <section className="grid gap-4 border border-line bg-surface p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold">
              <Link2 className="size-4 text-accent" />
              Links & dependencies ({(linksQuery.data ?? []).length})
            </h2>

            {(linksQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-text-muted">No linked work items.</p>
            ) : (
              <div className="divide-y divide-line border border-line">
                {(linksQuery.data ?? []).map((lnk) => {
                  const isSource = lnk.sourceId === item.id
                  const otherId = isSource ? lnk.targetId : lnk.sourceId
                  const otherKey = isSource ? lnk.targetKey : lnk.sourceKey
                  const otherTitle = isSource ? lnk.targetTitle : lnk.sourceTitle
                  return (
                    <div
                      key={lnk.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Badge tone="accent">{lnk.linkType}</Badge>
                        <Link
                          to={`/projects/${project.id}/work-items/${otherId}`}
                          className="truncate hover:text-accent hover:underline"
                        >
                          <span className="font-mono text-xs text-text-muted">
                            {otherKey}
                          </span>{' '}
                          {otherTitle}
                        </Link>
                      </div>
                      {canWrite && (
                        <button
                          type="button"
                          aria-label="Remove link"
                          onClick={() => removeLinkMutation.mutate(lnk.id)}
                          className="text-text-muted hover:text-red-600"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!linkTargetId) return
                  addLinkMutation.mutate()
                }}
                className="grid gap-2 sm:grid-cols-[150px_1fr_auto]"
              >
                <Select
                  aria-label="Link type"
                  value={linkType}
                  onChange={(e) => setLinkType(e.target.value as WorkItemLinkType)}
                >
                  {WORK_ITEM_LINK_TYPES.map((lt) => (
                    <option key={lt} value={lt}>
                      {lt}
                    </option>
                  ))}
                </Select>
                <div className="grid gap-1.5">
                  <Input
                    aria-label="Search work item to link"
                    value={linkSearch}
                    onChange={(e) => {
                      setLinkSearch(e.target.value)
                      setLinkTargetId('')
                    }}
                    placeholder="Search key or title (min 2 chars)…"
                  />
                  {(searchQuery.data ?? []).length > 0 && !linkTargetId && (
                    <div className="max-h-36 divide-y divide-line overflow-y-auto border border-line bg-surface">
                      {(searchQuery.data ?? [])
                        .filter((r) => r.id !== item.id)
                        .map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              setLinkTargetId(res.id)
                              setLinkSearch(`${res.key} · ${res.title}`)
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-muted"
                          >
                            <span className="font-mono text-text-muted">{res.key}</span>
                            <span className="truncate">{res.title}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!linkTargetId || addLinkMutation.isPending}
                >
                  Link
                </Button>
              </form>
            )}
          </section>

          {/* Time Logs */}
          <section className="grid gap-4 border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                <Clock className="size-4 text-accent" />
                Time logs
              </h2>
              <span className="font-mono text-xs text-text-muted tabular-nums">
                {item.spentHours}h spent
                {item.estimateHours !== null ? ` / ${item.estimateHours}h est.` : ''}
              </span>
            </div>

            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!logHours || Number(logHours) <= 0) return
                  createTimeLogMutation.mutate()
                }}
                className="grid gap-2 sm:grid-cols-[100px_1fr_auto]"
              >
                <Input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="1000"
                  aria-label="Hours"
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                  placeholder="Hours"
                  required
                />
                <Input
                  aria-label="Work note"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="What did you work on?"
                />
                <Button type="submit" size="sm" disabled={createTimeLogMutation.isPending}>
                  Log time
                </Button>
              </form>
            )}

            {(timeLogsQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-text-muted">No time logged yet.</p>
            ) : (
              <div className="divide-y divide-line border border-line">
                {(timeLogsQuery.data ?? []).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        id={log.userId}
                        name={log.userDisplayName}
                        src={log.userAvatarUrl}
                        size="sm"
                      />
                      <div>
                        <p className="text-xs font-medium">
                          {log.userDisplayName} ·{' '}
                          <span className="font-mono">{log.hours}h</span>
                        </p>
                        {log.description && (
                          <p className="text-xs text-text-muted">{log.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-text-muted tabular-nums">
                        {formatDate(log.loggedAt)}
                      </span>
                      {canWrite && (
                        <button
                          type="button"
                          aria-label="Delete time log"
                          onClick={() => deleteTimeLogMutation.mutate(log.id)}
                          className="text-text-muted hover:text-red-600"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Reopen history */}
          {item.reopenHistory.length > 0 && (
            <section className="grid gap-3 border border-line bg-surface p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold">
                <RotateCcw className="size-4 text-amber-600" />
                Reopen history ({item.reopenHistory.length})
              </h2>
              <div className="divide-y divide-line border border-line text-xs">
                {item.reopenHistory.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <span>
                      <strong>{ev.reopenedByDisplayName}</strong> moved from{' '}
                      <Badge>{ev.fromStatusName}</Badge> to{' '}
                      <Badge>{ev.toStatusName}</Badge>
                    </span>
                    <span className="text-text-muted tabular-nums">
                      {formatDateTime(ev.reopenedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right metadata sidebar */}
        <aside className="grid h-fit gap-4 border border-line bg-surface p-5">
          <FormField id="meta-status" label="Status">
            <Select
              id="meta-status"
              value={item.statusId}
              disabled={!canWrite || moveMutation.isPending}
              onChange={(e) => moveMutation.mutate(e.target.value)}
            >
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="meta-priority" label="Priority">
            <Select
              id="meta-priority"
              value={item.priority}
              disabled={!canWrite}
              onChange={(e) =>
                updateMutation.mutate({
                  priority: e.target.value as WorkItemPriority,
                })
              }
            >
              {WORK_ITEM_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="meta-assignee" label="Assignee">
            <Select
              id="meta-assignee"
              value={item.assigneeId ?? ''}
              disabled={!canWrite}
              onChange={(e) =>
                updateMutation.mutate({ assigneeId: e.target.value || null })
              }
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            id="meta-reporter"
            label="Reporter"
            hint={
              item.reporterInherited && item.reporterInheritedFromKey
                ? `Inherited from ${item.reporterInheritedFromKey}`
                : undefined
            }
          >
            <Select
              id="meta-reporter"
              value={item.effectiveReporterId ?? ''}
              disabled={!canWrite || item.reporterInherits}
              onChange={(e) =>
                updateMutation.mutate({
                  reporterId: e.target.value || null,
                  inheritReporter: false,
                })
              }
            >
              <option value="">None</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
            {item.parentId && canWrite && (
              <label className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                <input
                  type="checkbox"
                  checked={item.reporterInherits}
                  onChange={(e) =>
                    updateMutation.mutate({ inheritReporter: e.target.checked })
                  }
                />
                Inherit from parent
              </label>
            )}
          </FormField>

          {project.settings.storyPoints && (
            <FormField id="meta-sp" label="Story points">
              <Input
                id="meta-sp"
                type="number"
                min={0}
                max={200}
                step="0.5"
                defaultValue={item.storyPoints ?? ''}
                disabled={!canWrite}
                onBlur={(e) => {
                  const next = e.target.value === '' ? null : Number(e.target.value)
                  if (next !== item.storyPoints) {
                    updateMutation.mutate({ storyPoints: next })
                  }
                }}
              />
            </FormField>
          )}

          <FormField id="meta-est" label="Estimate (hours)">
            <Input
              id="meta-est"
              type="number"
              min={0}
              step="0.5"
              defaultValue={item.estimateHours ?? ''}
              disabled={!canWrite}
              onBlur={(e) => {
                const next = e.target.value === '' ? null : Number(e.target.value)
                if (next !== item.estimateHours) {
                  updateMutation.mutate({ estimateHours: next })
                }
              }}
            />
          </FormField>

          <FormField id="meta-due" label="Due date">
            <Input
              id="meta-due"
              type="date"
              value={item.dueDate ? item.dueDate.slice(0, 10) : ''}
              disabled={!canWrite}
              onChange={(e) =>
                updateMutation.mutate({
                  dueDate: e.target.value
                    ? new Date(`${e.target.value}T00:00:00Z`).toISOString()
                    : null,
                })
              }
            />
          </FormField>

          <div className="grid gap-2 border-t border-line pt-3">
            <span className="text-xs font-medium tracking-wide text-text uppercase">
              Labels
            </span>
            {labels.length === 0 ? (
              <p className="text-xs text-text-muted">No project labels.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {labels.map((label) => {
                  const active = item.labelIds.includes(label.id)
                  return (
                    <button
                      key={label.id}
                      type="button"
                      disabled={!canWrite}
                      onClick={() => toggleLabel(label.id)}
                      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-xs ${active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line text-text-muted hover:border-accent'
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
            )}
          </div>

          <div className="border-t border-line pt-3 text-xs text-text-muted">
            <p>Category: {currentStatus?.category ?? '—'}</p>
            <p>Created: {formatDate(item.createdAt)}</p>
            <p>Updated: {formatDate(item.updatedAt)}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
