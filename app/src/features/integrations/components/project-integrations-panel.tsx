import {
  INTEGRATION_PROVIDERS,
  type IntegrationProvider,
  type ProjectIntegrationSecretDto,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, GitBranch, KeyRound, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { ICON_BUTTON, SETTINGS_FORM, SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { useProjectContext } from '../../projects'
import { integrationKeys, integrationsApi } from '../api/integrations-api'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'

export function ProjectIntegrationsPanel() {
  const { t } = useTranslation('integrations')
  const { project, hasPermission } = useProjectContext()
  const canManage = hasPermission('IntegrationManage')
  const queryClient = useQueryClient()
  const [askDelete, confirmDialog] = useConfirmDelete()

  const [provider, setProvider] = useState<IntegrationProvider>('GitLab')
  const [name, setName] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [revealed, setRevealed] = useState<ProjectIntegrationSecretDto | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const listQuery = useQuery({
    queryKey: integrationKeys.integrations(project.id),
    queryFn: () => integrationsApi.listIntegrations(project.id),
    enabled: canManage,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      integrationsApi.createIntegration(project.id, {
        provider,
        name: name.trim(),
        repositoryUrl: repoUrl.trim() ? repoUrl.trim() : null,
      }),
    onSuccess: (created) => {
      setName('')
      setRepoUrl('')
      setNotice({
        tone: 'success',
        text: t('inbound.notices.added', { provider: created.provider }),
      })
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.integrations(project.id),
      })
    },
    onError: (err) => {
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('inbound.errors.createFailed'),
      })
    },
  })

  const secretMutation = useMutation({
    mutationFn: (integId: string) =>
      integrationsApi.getIntegrationSecret(project.id, integId),
    onSuccess: (sec) => setRevealed(sec),
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('inbound.errors.loadSecretFailed'),
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: (integId: string) =>
      integrationsApi.deleteIntegration(project.id, integId),
    onSuccess: () => {
      setRevealed(null)
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.integrations(project.id),
      })
    },
  })

  if (!canManage) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setNotice(null)
    createMutation.mutate()
  }

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text)
    setNotice({ tone: 'success', text: t('inbound.notices.copied', { label }) })
  }

  return (
    <SettingsCard
      icon={GitBranch}
      title={t('inbound.title')}
      description={<Trans ns="integrations" i18nKey="inbound.description" values={{ example: `${project.key}-12 #close` }} components={{ code: <code /> }} />}
    >
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <form
        onSubmit={handleSubmit}
        className={`${SETTINGS_FORM} md:grid-cols-4`}
      >
        <FormField id="integ-provider" label={t('inbound.form.providerLabel')}>
          <Select
            id="integ-provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as IntegrationProvider)}
          >
            {INTEGRATION_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="integ-name" label={t('inbound.form.nameLabel')}>
          <Input
            id="integ-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('inbound.form.namePlaceholder')}
            required
          />
        </FormField>
        <FormField id="integ-repo" label={t('inbound.form.repoUrlLabel')}>
          <Input
            id="integ-repo"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder={t('inbound.form.repoUrlPlaceholder')}
          />
        </FormField>
        <div className="flex items-end">
          <Button type="submit" disabled={createMutation.isPending}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('inbound.form.addButton')}
          </Button>
        </div>
      </form>

      {revealed && (
        <div className="grid gap-2 rounded-2xl border border-accent bg-surface-muted p-4 text-xs">
          <div className="font-semibold text-text">
            {t('inbound.credentials.title')}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-text-muted">
              {t('inbound.credentials.webhookUrlLabel')}
            </span>
            <code className="min-w-0 break-all rounded-lg bg-surface px-2 py-1 text-text">
              {revealed.webhookUrl}
            </code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                copyText(
                  revealed.webhookUrl,
                  t('inbound.credentials.webhookUrlName'),
                )
              }
            >
              <Copy className="mr-1 h-3 w-3" />
              {t('inbound.credentials.copyUrl')}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-text-muted">
              {t('inbound.credentials.secretLabel')}
            </span>
            <code className="min-w-0 break-all rounded-lg bg-surface px-2 py-1 text-text">
              {revealed.secret}
            </code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                copyText(revealed.secret, t('inbound.credentials.secretName'))
              }
            >
              <Copy className="mr-1 h-3 w-3" />
              {t('inbound.credentials.copySecret')}
            </Button>
          </div>
        </div>
      )}

      <ul className={SETTINGS_LIST}>
        {(listQuery.data ?? []).length === 0 ? (
          <li className="px-1 py-2 text-sm text-text-muted">{t('inbound.empty')}</li>
        ) : (
          (listQuery.data ?? []).map((item) => (
            <li key={item.id} className={`${SETTINGS_ROW} justify-between`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{item.provider}</Badge>
                  <span className="text-sm font-medium text-text">
                    {item.name}
                  </span>
                </div>
                <div className="mt-1 truncate text-xs text-text-muted">
                  {item.webhookUrl}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => secretMutation.mutate(item.id)}
                >
                  <KeyRound className="mr-1 h-3.5 w-3.5" />
                  {t('inbound.actions.secretAndUrl')}
                </Button>
                <button
                  type="button"
                  className={`${ICON_BUTTON} hover:!text-red-600`}
                  aria-label={t('inbound.actions.deleteAria', {
                    name: item.name,
                  })}
                  onClick={() => askDelete(item.name, () => deleteMutation.mutate(item.id))}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))
        )}
      </ul>
      {confirmDialog}
    </SettingsCard>
  )
}
