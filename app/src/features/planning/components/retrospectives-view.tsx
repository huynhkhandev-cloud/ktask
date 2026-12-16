import {
  RETRO_TEMPLATES,
  type RetroDto,
  type RetroTemplate,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock, Plus, ThumbsUp, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { useProjectContext } from '../../projects'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { planningApi, planningKeys } from '../api/planning-api'

export function RetrospectivesView() {
  const { t, i18n } = useTranslation('planning')
  const { user } = useSession()
  const { project, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()

  const canManage = hasPermission('SprintManage')
  const canContribute = hasPermission('RetroContribute')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [template, setTemplate] = useState<RetroTemplate>('StartStopContinue')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const retrosQuery = useQuery({
    queryKey: planningKeys.retros(workspaceId, project.id),
    queryFn: () => planningApi.listRetros(project.id),
    enabled: Boolean(workspaceId),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: planningKeys.retros(workspaceId, project.id),
    })
  }

  const createMutation = useMutation({
    mutationFn: () =>
      planningApi.createRetro(project.id, {
        title: title.trim(),
        template,
      }),
    onSuccess: (created) => {
      setTitle('')
      setCreateOpen(false)
      setSelectedId(created.id)
      setError(null)
      invalidate()
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('retro.createError'),
      ),
  })

  const closeMutation = useMutation({
    mutationFn: (retroId: string) => planningApi.closeRetro(retroId),
    onSuccess: invalidate,
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('retro.closeError'),
      ),
  })

  const addItemMutation = useMutation({
    mutationFn: ({
      retroId,
      columnKey,
      content,
    }: {
      retroId: string
      columnKey: string
      content: string
    }) => planningApi.addRetroItem(retroId, { columnKey, content }),
    onSuccess: (_res, vars) => {
      setDrafts((prev) => ({ ...prev, [vars.columnKey]: '' }))
      setError(null)
      invalidate()
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, i18n.t)
          : t('retro.addCardError'),
      ),
  })

  const deleteItemMutation = useMutation({
    mutationFn: ({ retroId, itemId }: { retroId: string; itemId: string }) =>
      planningApi.deleteRetroItem(retroId, itemId),
    onSuccess: invalidate,
  })

  const voteMutation = useMutation({
    mutationFn: ({ retroId, itemId }: { retroId: string; itemId: string }) =>
      planningApi.voteRetroItem(retroId, itemId),
    onSuccess: invalidate,
  })

  const retros = retrosQuery.data ?? []
  const activeRetro: RetroDto | null =
    retros.find((r) => r.id === selectedId) ?? retros[0] ?? null

  if (project.type === 'Kanban') {
    return (
      <Banner tone="info">
        {t('retro.kanbanUnavailable')}
      </Banner>
    )
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {retros.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium ${
                activeRetro?.id === r.id
                  ? 'border-accent bg-accent text-white'
                  : 'border-line bg-surface text-text-muted hover:border-accent hover:text-text'
              }`}
            >
              {r.title}
              <span className="opacity-75">
                ({t(`retro.statuses.${r.status}`, { defaultValue: r.status })})
              </span>
            </button>
          ))}
        </div>

        {canManage && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            {t('retro.newRetro')}
          </Button>
        )}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {retrosQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('retro.loading')}</p>
      ) : !activeRetro ? (
        <div className="border border-dashed border-line bg-surface py-14 text-center text-sm text-text-muted">
          {t('retro.empty')}
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-5 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold">
                {activeRetro.title}
              </h2>
              <Badge>
                {t(`retro.templates.${activeRetro.template}`, {
                  defaultValue: activeRetro.template,
                })}
              </Badge>
              <Badge tone={activeRetro.status === 'Open' ? 'success' : 'neutral'}>
                {t(`retro.statuses.${activeRetro.status}`, {
                  defaultValue: activeRetro.status,
                })}
              </Badge>
            </div>
            {canManage && activeRetro.status === 'Open' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => closeMutation.mutate(activeRetro.id)}
              >
                <Lock className="size-3.5" />
                {t('retro.closeRetro')}
              </Button>
            )}
          </div>

          <div
            className={`grid gap-4 ${
              activeRetro.columns.length === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'
            }`}
          >
            {activeRetro.columns.map((col) => {
              const colLabel = t(`retro.columns.${col.key}`, {
                defaultValue: col.label,
              })
              const colItems = activeRetro.items.filter(
                (i) => i.columnKey === col.key,
              )
              const draft = drafts[col.key] ?? ''
              return (
                <section
                  key={col.key}
                  className="flex flex-col border border-line bg-surface"
                >
                  <header className="flex items-center justify-between border-b border-line bg-surface-muted/40 px-4 py-2.5">
                    <h3 className="text-xs font-semibold tracking-wider uppercase">
                      {colLabel}
                    </h3>
                    <span className="font-mono text-xs text-text-muted">
                      {colItems.length}
                    </span>
                  </header>

                  <div className="grid flex-1 gap-2.5 p-3">
                    {colItems.map((item) => (
                      <div
                        key={item.id}
                        className="grid gap-2 border border-line bg-surface-muted/20 p-3 text-sm"
                      >
                        <p className="whitespace-pre-wrap">{item.content}</p>
                        <div className="flex items-center justify-between text-xs text-text-muted">
                          <span>{item.authorName}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={t('retro.voteAria', {
                                count: item.votes,
                              })}
                              disabled={
                                !canContribute || activeRetro.status === 'Closed'
                              }
                              onClick={() =>
                                voteMutation.mutate({
                                  retroId: activeRetro.id,
                                  itemId: item.id,
                                })
                              }
                              className={`inline-flex items-center gap-1 border px-2 py-0.5 ${
                                item.votedByMe
                                  ? 'border-accent bg-accent-soft text-accent'
                                  : 'border-line bg-surface hover:border-accent'
                              }`}
                            >
                              <ThumbsUp className="size-3" />
                              {item.votes}
                            </button>
                            {item.authorId === user?.id &&
                              activeRetro.status === 'Open' && (
                                <button
                                  type="button"
                                  aria-label={t('retro.deleteCardAria')}
                                  onClick={() =>
                                    deleteItemMutation.mutate({
                                      retroId: activeRetro.id,
                                      itemId: item.id,
                                    })
                                  }
                                  className="text-text-muted hover:text-red-600"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {canContribute && activeRetro.status === 'Open' && (
                    <form
                      onSubmit={(e: FormEvent) => {
                        e.preventDefault()
                        if (!draft.trim()) return
                        addItemMutation.mutate({
                          retroId: activeRetro.id,
                          columnKey: col.key,
                          content: draft.trim(),
                        })
                      }}
                      className="flex gap-1.5 border-t border-line p-2.5"
                    >
                      <Input
                        aria-label={t('retro.addCardAria', { column: colLabel })}
                        value={draft}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [col.key]: e.target.value,
                          }))
                        }
                        placeholder={t('retro.notePlaceholder')}
                        className="text-xs"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!draft.trim() || addItemMutation.isPending}
                      >
                        {t('retro.addCard')}
                      </Button>
                    </form>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('retro.createDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!title.trim()) return
            createMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="rt-title" label={t('retro.createDialog.titleLabel')}>
            <Input
              id="rt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('retro.createDialog.titlePlaceholder')}
              required
            />
          </FormField>
          <FormField id="rt-tpl" label={t('retro.createDialog.templateLabel')}>
            <Select
              id="rt-tpl"
              value={template}
              onChange={(e) => setTemplate(e.target.value as RetroTemplate)}
            >
              {RETRO_TEMPLATES.map((tpl) => (
                <option key={tpl} value={tpl}>
                  {t(`retro.templates.${tpl}`, { defaultValue: tpl })}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {t('retro.createDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
