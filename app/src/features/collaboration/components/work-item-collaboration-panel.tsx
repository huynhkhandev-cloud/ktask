import type { AttachmentDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AtSign,
  Download,
  Eye,
  FileText,
  MessageSquare,
  Paperclip,
  Pencil,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useSession } from '../../auth'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Avatar, Badge, Banner } from '../../../shared/ui/display'
import { Textarea } from '../../../shared/ui/form-controls'
import { MarkdownView } from '../../../shared/ui/markdown-view'
import { collaborationApi, collaborationKeys } from '../api/collaboration-api'

type PanelTab = 'comments' | 'attachments' | 'activity' | 'audit'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function renderCommentText(body: string): string {
  return body.replace(/@\[([^\]]+)\]\(user:[^)]+\)/g, '**@$1**')
}

export function WorkItemCollaborationPanel({
  workItemId,
}: {
  workItemId: string
}) {
  const { formatDate, formatDateTime } = useFormatters()
  const { user } = useSession()
  const { members, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<PanelTab>('comments')
  const [commentBody, setCommentBody] = useState('')
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentDto | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)

  const canComment = hasPermission('CommentWrite')
  const canWrite = hasPermission('WorkItemWrite')
  const canAudit = hasPermission('AuditRead')

  const commentsQuery = useQuery({
    queryKey: collaborationKeys.comments(workspaceId, workItemId),
    queryFn: () => collaborationApi.listComments(workItemId),
    enabled: Boolean(workspaceId),
  })

  const attachmentsQuery = useQuery({
    queryKey: collaborationKeys.attachments(workspaceId, workItemId),
    queryFn: () => collaborationApi.listAttachments(workItemId),
    enabled: Boolean(workspaceId),
  })

  const activityQuery = useQuery({
    queryKey: collaborationKeys.activity(workspaceId, workItemId),
    queryFn: () => collaborationApi.listActivity(workItemId),
    enabled: Boolean(workspaceId && tab === 'activity'),
  })

  const auditQuery = useQuery({
    queryKey: collaborationKeys.workItemAudit(workspaceId, workItemId),
    queryFn: () => collaborationApi.listWorkItemAudit(workItemId),
    enabled: Boolean(workspaceId && canAudit && tab === 'audit'),
  })

  const createCommentMutation = useMutation({
    mutationFn: () =>
      collaborationApi.createComment(workItemId, { body: commentBody.trim() }),
    onSuccess: () => {
      setCommentBody('')
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.comments(workspaceId, workItemId),
      })
    },
    onError: (err) =>
      setError(err instanceof ApiError ? err.message : 'Unable to post comment.'),
  })

  const updateCommentMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      collaborationApi.updateComment(workItemId, id, { body }),
    onSuccess: () => {
      setEditingId(null)
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.comments(workspaceId, workItemId),
      })
    },
    onError: (err) =>
      setError(err instanceof ApiError ? err.message : 'Unable to update comment.'),
  })

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      collaborationApi.deleteComment(workItemId, commentId),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.comments(workspaceId, workItemId),
      }),
  })

  const uploadMutation = useMutation({
    mutationFn: (file: File) => collaborationApi.uploadAttachment(workItemId, file),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.attachments(workspaceId, workItemId),
      })
    },
    onError: (err) =>
      setError(err instanceof ApiError ? err.message : 'Upload failed.'),
  })

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      collaborationApi.deleteAttachment(workItemId, attachmentId),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.attachments(workspaceId, workItemId),
      }),
  })

  function insertMention(displayName: string, userId: string) {
    setCommentBody((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@[${displayName}](user:${userId}) `)
    setMentionPickerOpen(false)
  }

  function insertMarkdown(wrapper: string) {
    setCommentBody((prev) => `${prev}${wrapper}`)
  }

  return (
    <section className="grid gap-4 border border-line bg-surface p-5">
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {(
          [
            ['comments', `Comments (${commentsQuery.data?.total ?? 0})`, MessageSquare],
            ['attachments', `Attachments (${(attachmentsQuery.data ?? []).length})`, Paperclip],
            ['activity', 'Activity', Activity],
            ...(canAudit ? ([['audit', 'Audit', ShieldCheck]] as const) : []),
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${tab === id
              ? 'border-accent bg-accent text-white'
              : 'border-line bg-surface text-text-muted hover:border-accent hover:text-text'
              }`}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {tab === 'comments' && (
        <div className="grid gap-4">
          {(commentsQuery.data?.items ?? []).length === 0 ? (
            <p className="text-sm text-text-muted">No comments yet.</p>
          ) : (
            <div className="divide-y divide-line border border-line">
              {(commentsQuery.data?.items ?? []).map((comment) => {
                const isOwn = comment.authorId === user?.id
                return (
                  <div key={comment.id} className="grid gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar
                          id={comment.authorId}
                          name={comment.authorName}
                          src={comment.authorAvatarUrl}
                          size="sm"
                        />
                        <span className="text-xs font-semibold">
                          {comment.authorName}
                        </span>
                        <span className="text-xs text-text-muted tabular-nums">
                          {formatDateTime(comment.createdAt)}
                        </span>
                        {comment.isEdited && <Badge>Edited</Badge>}
                      </div>
                      {isOwn && canComment && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Edit comment"
                            onClick={() => {
                              setEditingId(comment.id)
                              setEditBody(comment.body)
                            }}
                            className="p-1 text-text-muted hover:text-text"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete comment"
                            onClick={() => deleteCommentMutation.mutate(comment.id)}
                            className="p-1 text-text-muted hover:text-red-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {editingId === comment.id ? (
                      <div className="grid gap-2">
                        <Textarea
                          rows={3}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            disabled={updateCommentMutation.isPending}
                            onClick={() =>
                              updateCommentMutation.mutate({
                                id: comment.id,
                                body: editBody.trim(),
                              })
                            }
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <MarkdownView content={renderCommentText(comment.body)} />
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {canComment && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                if (!commentBody.trim()) return
                createCommentMutation.mutate()
              }}
              className="grid gap-2 border border-line bg-surface-muted/30 p-3"
            >
              <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-2 text-xs">
                <button
                  type="button"
                  onClick={() => insertMarkdown('**bold**')}
                  className="border border-line bg-surface px-2 py-0.5 font-bold hover:border-accent"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdown('`code`')}
                  className="border border-line bg-surface px-2 py-0.5 font-mono hover:border-accent"
                >
                  code
                </button>
                <button
                  type="button"
                  onClick={() => insertMarkdown('\n- ')}
                  className="border border-line bg-surface px-2 py-0.5 hover:border-accent"
                >
                  List
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMentionPickerOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 border border-line bg-surface px-2 py-0.5 hover:border-accent"
                  >
                    <AtSign className="size-3" />
                    Mention
                  </button>
                  {mentionPickerOpen && (
                    <div className="absolute left-0 z-20 mt-1 max-h-44 w-56 divide-y divide-line overflow-y-auto border border-line bg-surface shadow-md">
                      {members.map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => insertMention(m.displayName, m.userId)}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-muted"
                        >
                          <Avatar
                            id={m.userId}
                            name={m.displayName}
                            src={m.avatarUrl}
                            size="sm"
                          />
                          <span className="truncate">{m.displayName}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <Textarea
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Write a comment or use @ Mention to notify teammates…"
              />

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={!commentBody.trim() || createCommentMutation.isPending}
                >
                  {createCommentMutation.isPending ? 'Posting…' : 'Post comment'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'attachments' && (
        <div className="grid gap-4">
          {canWrite && (
            <label className="grid cursor-pointer place-items-center gap-2 border border-dashed border-line bg-surface-muted/30 p-6 text-center hover:border-accent">
              <Upload className="size-5 text-accent" />
              <span className="text-xs font-medium">
                {uploadMutation.isPending
                  ? 'Uploading attachment…'
                  : 'Click to upload attachment (images, video, PDF preview inline)'}
              </span>
              <input
                type="file"
                className="hidden"
                disabled={uploadMutation.isPending}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) uploadMutation.mutate(file)
                  e.target.value = ''
                }}
              />
            </label>
          )}

          {(attachmentsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-text-muted">No attachments uploaded.</p>
          ) : (
            <div className="divide-y divide-line border border-line">
              {(attachmentsQuery.data ?? []).map((att) => (
                <div
                  key={att.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="size-4 shrink-0 text-text-muted" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{att.fileName}</p>
                      <p className="text-xs text-text-muted">
                        {formatBytes(att.sizeBytes)} · {att.uploadedByName} ·{' '}
                        {formatDate(att.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {att.isInlinePreviewable && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewAttachment(att)}
                      >
                        <Eye className="size-3.5" />
                        Preview
                      </Button>
                    )}
                    <a
                      href={att.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 border border-line bg-surface px-2.5 py-1.5 text-xs font-medium hover:border-accent"
                    >
                      <Download className="size-3.5" />
                      Download
                    </a>
                    {canWrite && (
                      <Button
                        variant="danger"
                        size="sm"
                        aria-label={`Delete ${att.fileName}`}
                        onClick={() => deleteAttachmentMutation.mutate(att.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div className="divide-y divide-line border border-line text-xs">
          {(activityQuery.data ?? []).length === 0 ? (
            <p className="p-4 text-text-muted">No recorded activity yet.</p>
          ) : (
            (activityQuery.data ?? []).map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Avatar
                    id={ev.actorId}
                    name={ev.actorName}
                    src={ev.actorAvatarUrl}
                    size="sm"
                  />
                  <span className="font-medium">{ev.actorName}</span>
                  <Badge>{ev.action}</Badge>
                  {ev.field && (
                    <span className="text-text-muted">
                      {ev.field}: {ev.oldValue ?? '—'} → {ev.newValue ?? '—'}
                    </span>
                  )}
                </div>
                <span className="text-text-muted tabular-nums">
                  {formatDateTime(ev.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'audit' && canAudit && (
        <div className="divide-y divide-line border border-line text-xs">
          {(auditQuery.data?.items ?? []).length === 0 ? (
            <p className="p-4 text-text-muted">No audit entries.</p>
          ) : (
            (auditQuery.data?.items ?? []).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{entry.action}</Badge>
                  <span className="font-medium">{entry.actorName}</span>
                  <span>{entry.summary}</span>
                </div>
                <span className="text-text-muted tabular-nums">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <Dialog
        open={Boolean(previewAttachment)}
        onClose={() => setPreviewAttachment(null)}
        title={previewAttachment?.fileName ?? 'Preview'}
        maxWidth="2xl"
      >
        {previewAttachment &&
          (previewAttachment.contentType.startsWith('image/') ? (
            <img
              src={previewAttachment.downloadUrl}
              alt={previewAttachment.fileName}
              className="max-h-[70vh] w-full object-contain"
            />
          ) : previewAttachment.contentType.startsWith('video/') ? (
            <video
              controls
              src={previewAttachment.downloadUrl}
              className="max-h-[70vh] w-full"
            />
          ) : (
            <iframe
              title={previewAttachment.fileName}
              src={previewAttachment.downloadUrl}
              className="h-[70vh] w-full border border-line"
            />
          ))}
      </Dialog>
    </section>
  )
}
