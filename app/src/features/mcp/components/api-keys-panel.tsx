import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Key, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { SettingsEmpty } from '../../../shared/ui/settings-empty'
import { ICON_BUTTON, SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { useSession } from '../../auth'
import { mcpApi, mcpKeys } from '../api/mcp-api'

export function ApiKeysPanel() {
  const { t } = useTranslation('mcp')
  const { formatDate } = useFormatters()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const isAdmin =
    user?.workspaceRole === 'WorkspaceOwner' ||
    user?.workspaceRole === 'WorkspaceAdmin'
  const queryClient = useQueryClient()

  const [name, setName] = useState('')
  const [expiresInDays, setExpiresInDays] = useState('180')
  const [createdKey, setCreatedKey] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const keysQuery = useQuery({
    queryKey: mcpKeys.apiKeys(workspaceId),
    queryFn: () => mcpApi.listApiKeys(),
    enabled: Boolean(workspaceId && isAdmin),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      mcpApi.createApiKey({
        name: name.trim(),
        expiresInDays: expiresInDays ? Number(expiresInDays) : null,
      }),
    onSuccess: (created) => {
      setName('')
      setCreatedKey(created.apiKey)
      setNotice({
        tone: 'success',
        text: t('apiKeys.notices.created'),
      })
      void queryClient.invalidateQueries({
        queryKey: mcpKeys.apiKeys(workspaceId),
      })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('apiKeys.errors.createFailed'),
      }),
  })

  const revokeMutation = useMutation({
    mutationFn: (id: string) => mcpApi.revokeApiKey(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: mcpKeys.apiKeys(workspaceId),
      }),
  })

  if (!workspaceId || !isAdmin) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setNotice(null)
    createMutation.mutate()
  }

  return (
    <SettingsCard
      icon={Key}
      title={t('apiKeys.title')}
      description={<Trans ns="mcp" i18nKey="apiKeys.description" components={{ code: <code /> }} />}
    >
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {createdKey && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-accent/50 bg-accent/5 p-3 text-xs">
          <span className="font-semibold text-ink">
            {t('apiKeys.createdLabel')}
          </span>
          <code className="break-all rounded bg-surface px-2 py-0.5 text-ink">
            {createdKey}
          </code>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void navigator.clipboard?.writeText(createdKey)}
          >
            <Copy className="mr-1 h-3 w-3" />
            {t('apiKeys.copy')}
          </Button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto]"
      >
        <FormField id="apikey-name" label={t('apiKeys.form.nameLabel')}>
          <Input
            id="apikey-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('apiKeys.form.namePlaceholder')}
            required
          />
        </FormField>
        <FormField id="apikey-days" label={t('apiKeys.form.expiresLabel')}>
          <Input
            id="apikey-days"
            type="number"
            min={1}
            max={365}
            placeholder="∞"
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
          />
        </FormField>
        <div className="flex items-end">
          <Button type="submit" disabled={createMutation.isPending}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('apiKeys.form.createButton')}
          </Button>
        </div>
      </form>

      {(keysQuery.data ?? []).length === 0 ? (
        <SettingsEmpty icon={Key}>{t('apiKeys.empty')}</SettingsEmpty>
      ) : (
        <div className={SETTINGS_LIST}>
          {(keysQuery.data ?? []).map((k) => {
            const metaText = k.expiresAt
              ? k.lastUsedAt
                ? t('tokenMeta.expiresAndLastUsed', {
                    expiresAt: formatDate(k.expiresAt),
                    lastUsedAt: formatDate(k.lastUsedAt),
                  })
                : t('tokenMeta.expiresNeverUsed', {
                    expiresAt: formatDate(k.expiresAt),
                  })
              : k.lastUsedAt
                ? t('tokenMeta.noExpiryLastUsed', {
                    lastUsedAt: formatDate(k.lastUsedAt),
                  })
                : t('tokenMeta.noExpiryNeverUsed')
            return (
              <div
                key={k.id}
                className={`${SETTINGS_ROW} justify-between text-xs`}
              >
                <div>
                  <span className="font-medium text-ink">{k.name}</span>{' '}
                  <Badge tone="neutral">{k.prefix}…</Badge>
                  <div className="mt-0.5 text-ink-muted">{metaText}</div>
                </div>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={t('apiKeys.actions.revokeAria', { name: k.name })}
                  onClick={() => revokeMutation.mutate(k.id)}
                >
                  <Trash2 className="size-4 text-danger" aria-hidden="true" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </SettingsCard>
  )
}
