import type { WikiPageTreeNodeDto } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FolderInput,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { pushToast } from '../../../shared/lib/toast-store'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { MarkdownView } from '../../../shared/ui/markdown-view'
import { wikiApi, wikiKeys } from '../api/wiki-api'

function flattenTree(
  nodes: readonly WikiPageTreeNodeDto[],
): Array<{ id: string; title: string; parentId: string | null }> {
  const out: Array<{ id: string; title: string; parentId: string | null }> = []
  const walk = (list: readonly WikiPageTreeNodeDto[]) => {
    for (const n of list) {
      out.push({ id: n.id, title: n.title, parentId: n.parentId })
      walk(n.children)
    }
  }
  walk(nodes)
  return out
}

export function ProjectWikiView() {
  const { project, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const canWrite = hasPermission('WikiWrite')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [draftTitle, setDraftTitle] = useState<string | null>(null)
  const [draftContent, setDraftContent] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState(true)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveTargetParent, setMoveTargetParent] = useState<string>('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const treeQuery = useQuery({
    queryKey: wikiKeys.tree(workspaceId, project.id),
    queryFn: () => wikiApi.getTree(project.id),
    enabled: Boolean(workspaceId),
  })

  const tree = useMemo(() => treeQuery.data ?? [], [treeQuery.data])
  const flatPages = useMemo(() => flattenTree(tree), [tree])
  const activePageId = selectedId ?? flatPages[0]?.id ?? null

  const pageQuery = useQuery({
    queryKey: wikiKeys.page(workspaceId, project.id, activePageId ?? ''),
    queryFn: () => wikiApi.getPage(project.id, activePageId!),
    enabled: Boolean(workspaceId && activePageId),
  })

  const page = pageQuery.data
  const title = draftTitle ?? page?.title ?? ''
  const content = draftContent ?? page?.content ?? ''
  const isDirty = draftTitle !== null || draftContent !== null

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: wikiKeys.tree(workspaceId, project.id),
    })
    if (activePageId) {
      void queryClient.invalidateQueries({
        queryKey: wikiKeys.page(workspaceId, project.id, activePageId),
      })
    }
  }

  const createMutation = useMutation({
    mutationFn: (parentId: string | null) =>
      wikiApi.createPage(project.id, {
        parentId,
        title: parentId ? 'Untitled subpage' : 'Untitled page',
        content: '# Overview\n\nStart writing documentation here.',
      }),
    onSuccess: (created) => {
      setDraftTitle(null)
      setDraftContent(null)
      setSelectedId(created.id)
      setPreviewMode(false)
      setNotice({ tone: 'success', text: 'Page created.' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to create page.',
      }),
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      wikiApi.updatePage(project.id, activePageId!, {
        title: title.trim() || 'Untitled page',
        content,
      }),
    onSuccess: () => {
      setDraftTitle(null)
      setDraftContent(null)
      setNotice({ tone: 'success', text: 'Wiki page saved.' })
      pushToast({ tone: 'success', title: 'Wiki page saved' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to save page.',
      }),
  })

  const moveMutation = useMutation({
    mutationFn: () =>
      wikiApi.movePage(project.id, activePageId!, {
        newParentId: moveTargetParent || null,
        newSortOrder: 0,
      }),
    onSuccess: () => {
      setMoveOpen(false)
      setNotice({ tone: 'success', text: 'Page moved.' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Cannot move page there.',
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: (pageId: string) => wikiApi.deletePage(project.id, pageId),
    onSuccess: () => {
      setSelectedId(null)
      setDraftTitle(null)
      setDraftContent(null)
      setNotice({ tone: 'success', text: 'Page and subpages deleted.' })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to delete page.',
      }),
  })

  function selectPage(id: string) {
    if (isDirty && !window.confirm('Discard unsaved edits on this page?')) return
    setDraftTitle(null)
    setDraftContent(null)
    setSelectedId(id)
  }

  function renderTree(nodes: readonly WikiPageTreeNodeDto[], depth = 0) {
    return nodes.map((node) => {
      const isCollapsed = collapsed.has(node.id)
      const isSelected = node.id === activePageId
      return (
        <div key={node.id}>
          <div
            className={`flex items-center justify-between gap-1 px-2 py-1.5 text-xs ${isSelected
              ? 'bg-accent-soft font-semibold text-accent'
              : 'text-text hover:bg-surface-muted/60'
              }`}
            style={{ paddingLeft: `${8 + depth * 16}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {node.children.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => {
                      const next = new Set(prev)
                      if (next.has(node.id)) next.delete(node.id)
                      else next.add(node.id)
                      return next
                    })
                  }
                  className="text-text-muted"
                >
                  {isCollapsed ? (
                    <ChevronRight className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
              ) : (
                <span className="inline-block w-3.5" />
              )}
              <button
                type="button"
                onClick={() => selectPage(node.id)}
                className="truncate text-left"
              >
                {node.title}
              </button>
            </div>
            {canWrite && (
              <button
                type="button"
                title="Add child page"
                onClick={() => createMutation.mutate(node.id)}
                className="p-0.5 text-text-muted hover:text-accent"
              >
                <Plus className="size-3" />
              </button>
            )}
          </div>
          {!isCollapsed && node.children.length > 0 && renderTree(node.children, depth + 1)}
        </div>
      )
    })
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
      {/* Left tree pane */}
      <aside className="flex flex-col border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase">
            <BookOpen className="size-3.5 text-accent" />
            Pages
          </span>
          {canWrite && (
            <Button
              size="sm"
              variant="secondary"
              disabled={createMutation.isPending}
              onClick={() => createMutation.mutate(null)}
            >
              <Plus className="size-3.5" />
              New
            </Button>
          )}
        </div>
        <div className="divide-y divide-line/40 p-1.5">
          {tree.length === 0 ? (
            <p className="p-4 text-center text-xs text-text-muted">No wiki pages yet.</p>
          ) : (
            renderTree(tree)
          )}
        </div>
      </aside>

      {/* Right editor/reader pane */}
      <section className="grid h-fit gap-4 border border-line bg-surface p-5">
        {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

        {!activePageId || !page ? (
          <div className="py-12 text-center text-sm text-text-muted">
            Select or create a wiki page to begin.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={!previewMode ? 'primary' : 'secondary'}
                  onClick={() => setPreviewMode(false)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant={previewMode ? 'primary' : 'secondary'}
                  onClick={() => setPreviewMode(true)}
                >
                  Preview
                </Button>
              </div>
              {canWrite && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setMoveTargetParent(page.parentId ?? '')
                      setMoveOpen(true)
                    }}
                  >
                    <FolderInput className="size-3.5" />
                    Move
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => deleteMutation.mutate(page.id)}
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    disabled={!isDirty || saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    <Save className="size-3.5" />
                    {saveMutation.isPending ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              )}
            </div>

            {previewMode || !canWrite ? (
              <article className="grid gap-4">
                <h2 className="font-display text-2xl font-semibold">{title}</h2>
                <MarkdownView
                  content={content}
                  emptyText="This page is empty."
                />
              </article>
            ) : (
              <div className="grid gap-3">
                <Input
                  aria-label="Wiki page title"
                  value={title}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="font-display text-xl font-semibold"
                />
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    ['H2', '\n## Heading\n'],
                    ['Bold', '**bold**'],
                    ['Code', '\n```\ncode\n```\n'],
                    ['List', '\n- item\n'],
                  ].map(([label, snippet]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setDraftContent(`${content}${snippet}`)}
                      className="border border-line bg-surface-muted/40 px-2 py-0.5 hover:border-accent"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Textarea
                  aria-label="Wiki markdown content"
                  rows={14}
                  value={content}
                  onChange={(e) => setDraftContent(e.target.value)}
                  className="font-mono text-xs leading-relaxed"
                />
              </div>
            )}
          </>
        )}
      </section>

      <Dialog open={moveOpen} onClose={() => setMoveOpen(false)} title="Move page">
        <div className="grid gap-4">
          <FormField id="wk-parent" label="New parent page">
            <Select
              id="wk-parent"
              value={moveTargetParent}
              onChange={(e) => setMoveTargetParent(e.target.value)}
            >
              <option value="">Top-level (root)</option>
              {flatPages
                .filter((p) => p.id !== activePageId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setMoveOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={moveMutation.isPending}
              onClick={() => moveMutation.mutate()}
            >
              Move page
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
