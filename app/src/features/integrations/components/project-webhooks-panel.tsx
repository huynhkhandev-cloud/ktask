import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Plus, Trash2, Webhook } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { ICON_BUTTON, SETTINGS_FORM, SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { Switch } from '../../../shared/ui/switch'
import { useProjectContext } from '../../projects'
import { integrationKeys, integrationsApi } from '../api/integrations-api'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'

const WEBHOOK_EVENTS = ['TaskCreated', 'TaskMoved', 'TaskAssigned'] as const

export function ProjectWebhooksPanel() {
  const { t } = useTranslation('integrations')
  const { project, hasPermission } = useProjectContext()
  const canManage = hasPermission('WebhookManage')
  const queryClient = useQueryClient()
  const [askDelete, confirmDialog] = useConfirmDelete()

  const [name, setName] = useState('')
  const [targetUrl, setTargetUrl] = useState('')
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'TaskCreated',
    'TaskMoved',
  ])
  const [createdSecret, setCreatedSecret] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const listQuery = useQuery({
    queryKey: integrationKeys.webhooks(project.id),
    queryFn: () => integrationsApi.listWebhooks(project.id),
    enabled: canManage,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      integrationsApi.createWebhook(project.id, {
        name: name.trim(),
        targetUrl: targetUrl.trim(),
        events: selectedEvents,
      }),
    onSuccess: (created) => {
      setName('')
      setTargetUrl('')
      setCreatedSecret(created.secret)
      setNotice({
        tone: 'success',
        text: t('webhooks.notices.created'),
      })
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhooks(project.id),
      })
    },
    onError: (err) => {
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('webhooks.errors.createFailed'),
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.deleteWebhook(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhooks(project.id),
      })
    },
  })

  if (!canManage) return null

  const toggleEvent = (evt: string) => {
    setSelectedEvents((prev) =>
      prev.includes(evt) ? prev.filter((x) => x !== evt) : [...prev, evt],
    )
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !targetUrl.trim() || selectedEvents.length === 0) return
    setNotice(null)
    createMutation.mutate()
  }

  return (
    <SettingsCard
      icon={Webhook}
      title={t('webhooks.title')}
      description={<Trans ns="integrations" i18nKey="webhooks.description" components={{ code: <code /> }} />}
    >
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {createdSecret && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent bg-surface-muted p-3 text-xs">
          <span className="font-semibold text-text">
            {t('webhooks.signingSecretLabel')}
          </span>
          <code className="min-w-0 break-all rounded-lg bg-surface px-2 py-1 text-text">
            {createdSecret}
          </code>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void navigator.clipboard?.writeText(createdSecret)}
          >
            <Copy className="mr-1 h-3 w-3" />
            {t('webhooks.copy')}
          </Button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`${SETTINGS_FORM}`}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <FormField id="wh-name" label={t('webhooks.form.nameLabel')}>
            <Input
              id="wh-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('webhooks.form.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="wh-target" label={t('webhooks.form.targetUrlLabel')}>
            <Input
              id="wh-target"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder={t('webhooks.form.targetUrlPlaceholder')}
              required
            />
          </FormField>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {WEBHOOK_EVENTS.map((evt) => (
              <Switch
                key={evt}
                label={t(`events.${evt}`, { defaultValue: evt })}
                checked={selectedEvents.includes(evt)}
                onChange={() => toggleEvent(evt)}
              />
            ))}
          </div>
          <Button type="submit" disabled={createMutation.isPending}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('webhooks.form.addButton')}
          </Button>
        </div>
      </form>

      <ul className={SETTINGS_LIST}>
        {(listQuery.data ?? []).length === 0 ? (
          <li className="px-1 py-2 text-sm text-text-muted">
            {t('webhooks.empty')}
          </li>
        ) : (
          (listQuery.data ?? []).map((sub) => (
            <li key={sub.id} className={`${SETTINGS_ROW} justify-between`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-text">
                    {sub.name}
                  </span>
                  <Badge tone="neutral">{sub.secretPreview}</Badge>
                  {sub.lastStatusCode !== null && (
                    <Badge
                      tone={
                        sub.lastStatusCode >= 200 && sub.lastStatusCode < 300
                          ? 'success'
                          : 'danger'
                      }
                    >
                      {t('webhooks.httpStatus', { code: sub.lastStatusCode })}
                    </Badge>
                  )}
                </div>
                <div className="mt-0.5 truncate text-xs text-text-muted">
                  {sub.targetUrl} ·{' '}
                  {sub.events
                    .map((evt) => t(`events.${evt}`, { defaultValue: evt }))
                    .join(', ')}
                </div>
              </div>
              <button
                  type="button"
                  className={`${ICON_BUTTON} hover:!text-red-600`}
                  aria-label={t('webhooks.actions.deleteAria', {
                  name: sub.name,
                })}
                  onClick={() => askDelete(sub.name, () => deleteMutation.mutate(sub.id))}
                >
                  <Trash2 className="size-4" />
                </button>
            </li>
          ))
        )}
      </ul>
      {confirmDialog}
    </SettingsCard>
  )
}
