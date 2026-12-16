import type { ProjectGroupDto } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Archive, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { projectKeys, projectsApi } from '../api/projects-api'

export function ProjectGroupsDialog({
  open,
  onClose,
  workspaceId,
  groups,
}: {
  open: boolean
  onClose: () => void
  workspaceId: string | null
  groups: ProjectGroupDto[]
}) {
  const { t } = useTranslation('projects')
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState('#FF4B0B')
  const [error, setError] = useState<string | null>(null)

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: projectKeys.groups(workspaceId) })
    void queryClient.invalidateQueries({ queryKey: projectKeys.all(workspaceId) })
  }

  const createMutation = useMutation({
    mutationFn: () =>
      projectsApi.createGroup({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        color,
      }),
    onSuccess: () => {
      setCode('')
      setName('')
      setError(null)
      invalidate()
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('groupsDialog.errors.createFailed'),
      ),
  })

  const toggleArchiveMutation = useMutation({
    mutationFn: (group: ProjectGroupDto) =>
      projectsApi.updateGroup(group.id, {
        status: group.status === 'Active' ? 'Archived' : 'Active',
      }),
    onSuccess: invalidate,
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('groupsDialog.errors.updateFailed'),
      ),
  })

  const deleteMutation = useMutation({
    mutationFn: (groupId: string) => projectsApi.deleteGroup(groupId),
    onSuccess: invalidate,
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('groupsDialog.errors.deleteFailed'),
      ),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!code.trim() || !name.trim()) return
    createMutation.mutate()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('groupsDialog.title')}
      description={t('groupsDialog.description')}
      maxWidth="lg"
    >
      <div className="grid gap-5">
        {error && <Banner tone="error">{error}</Banner>}

        <form
          onSubmit={handleSubmit}
          className="grid gap-3 border border-line bg-surface-muted/40 p-4 sm:grid-cols-[120px_1fr_90px_auto] sm:items-end"
        >
          <FormField id="pg-code" label={t('groupsDialog.fields.code')}>
            <Input
              id="pg-code"
              value={code}
              maxLength={20}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
              }
              placeholder={t('groupsDialog.fields.codePlaceholder')}
              required
            />
          </FormField>
          <FormField id="pg-name" label={t('groupsDialog.fields.name')}>
            <Input
              id="pg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('groupsDialog.fields.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="pg-color" label={t('groupsDialog.fields.color')}>
            <Input
              id="pg-color"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-9 cursor-pointer p-1"
            />
          </FormField>
          <Button type="submit" disabled={createMutation.isPending}>
            {t('groupsDialog.add')}
          </Button>
        </form>

        {groups.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-muted">
            {t('groupsDialog.empty')}
          </p>
        ) : (
          <div className="divide-y divide-line border border-line">
            {groups.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="size-3 shrink-0"
                    style={{ backgroundColor: g.color }}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-text-muted">
                        {g.code}
                      </span>
                      <span className="text-sm font-medium">{g.name}</span>
                      <Badge tone={g.status === 'Active' ? 'success' : 'neutral'}>
                        {t(`enums.statuses.${g.status}`, {
                          defaultValue: g.status,
                        })}
                      </Badge>
                    </div>
                    {g.projectCount !== undefined && (
                      <p className="text-xs text-text-muted">
                        {t('groupsDialog.projectCount', { count: g.projectCount })}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => toggleArchiveMutation.mutate(g)}
                    disabled={toggleArchiveMutation.isPending}
                  >
                    <Archive className="size-3.5" />
                    {g.status === 'Active'
                      ? t('groupsDialog.archive')
                      : t('groupsDialog.restore')}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    aria-label={t('groupsDialog.deleteAria', { name: g.name })}
                    onClick={() => deleteMutation.mutate(g.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  )
}
