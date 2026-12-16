import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
import { McpQuickInstall } from './mcp-quick-install'

export function McpTokensPanel() {
  const { t } = useTranslation('mcp')
  const { formatDate } = useFormatters()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const queryClient = useQueryClient()

  const [name, setName] = useState('')
  const [expiresInDays, setExpiresInDays] = useState('90')
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const tokensQuery = useQuery({
    queryKey: mcpKeys.tokens(workspaceId),
    queryFn: () => mcpApi.listMcpTokens(),
    enabled: Boolean(workspaceId),
  })

  const grantsQuery = useQuery({
    queryKey: mcpKeys.grants(),
    queryFn: () => mcpApi.listOAuthGrants(),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      mcpApi.createMcpToken({
        name: name.trim(),
        expiresInDays: expiresInDays ? Number(expiresInDays) : null,
      }),
    onSuccess: (created) => {
      setName('')
      setCreatedToken(created.token)
      setNotice({
        tone: 'success',
        text: t('tokens.notices.created'),
      })
      void queryClient.invalidateQueries({ queryKey: mcpKeys.tokens(workspaceId) })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('tokens.errors.createFailed'),
      }),
  })

  const revokeTokenMutation = useMutation({
    mutationFn: (id: string) => mcpApi.revokeMcpToken(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: mcpKeys.tokens(workspaceId) }),
  })

  const revokeGrantMutation = useMutation({
    mutationFn: (id: string) => mcpApi.revokeOAuthGrant(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: mcpKeys.grants() }),
  })

  if (!workspaceId) return null

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3100'
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setNotice(null)
    createMutation.mutate()
  }

  return (
    <>
      <McpQuickInstall url={`${origin}/mcp`} token={createdToken} />

      <SettingsCard icon={KeyRound} title={t('tokens.title')} description={t('tokens.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {createdToken && (
        <div className="grid gap-2 rounded-2xl border-2 border-accent/50 bg-accent/5 p-4 text-xs">
          <div className="font-semibold text-ink">
            {t('tokens.createdHeading')}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-surface px-2 py-1 text-ink">
              {createdToken}
            </code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void navigator.clipboard?.writeText(createdToken)}
            >
              <Copy className="mr-1 h-3 w-3" />
              {t('tokens.copyToken')}
            </Button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto]"
      >
        <FormField id="mcp-tok-name" label={t('tokens.form.nameLabel')}>
          <Input
            id="mcp-tok-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('tokens.form.namePlaceholder')}
            required
          />
        </FormField>
        <FormField id="mcp-tok-days" label={t('tokens.form.expiresLabel')}>
          <Input
            id="mcp-tok-days"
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
            {t('tokens.form.createButton')}
          </Button>
        </div>
      </form>
        {(tokensQuery.data ?? []).length === 0 ? (
          <SettingsEmpty icon={KeyRound}>{t('tokens.list.empty')}</SettingsEmpty>
        ) : (
          <div className={SETTINGS_LIST}>
            {(tokensQuery.data ?? []).map((token) => {
              const metaText = token.expiresAt
                ? token.lastUsedAt
                  ? t('tokenMeta.expiresAndLastUsed', {
                      expiresAt: formatDate(token.expiresAt),
                      lastUsedAt: formatDate(token.lastUsedAt),
                    })
                  : t('tokenMeta.expiresNeverUsed', {
                      expiresAt: formatDate(token.expiresAt),
                    })
                : token.lastUsedAt
                  ? t('tokenMeta.noExpiryLastUsed', {
                      lastUsedAt: formatDate(token.lastUsedAt),
                    })
                  : t('tokenMeta.noExpiryNeverUsed')
              return (
                <div
                  key={token.id}
                  className={`${SETTINGS_ROW} justify-between text-xs`}
                >
                  <div>
                    <span className="font-medium text-ink">{token.name}</span>{' '}
                    <Badge tone="neutral">{token.prefix}…</Badge>
                    <div className="mt-0.5 text-ink-muted">{metaText}</div>
                  </div>
                  <button
                    type="button"
                    className={ICON_BUTTON}
                    aria-label={t('tokens.list.revokeAria', { name: token.name })}
                    onClick={() => revokeTokenMutation.mutate(token.id)}
                  >
                    <Trash2 className="size-4 text-danger" aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <h3 className="flex items-center gap-2 border-t border-line pt-3 text-sm font-extrabold">
          <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
          {t('grants.title')}
        </h3>
        {(grantsQuery.data ?? []).length === 0 ? (
          <SettingsEmpty icon={ShieldCheck}>{t('grants.empty')}</SettingsEmpty>
        ) : (
          <div className={SETTINGS_LIST}>
            {(grantsQuery.data ?? []).map((g) => (
              <div
                key={g.id}
                className={`${SETTINGS_ROW} justify-between text-xs`}
              >
                <div>
                  <span className="font-medium text-ink">{g.clientName}</span>{' '}
                  <Badge tone="neutral">
                    {t('grants.workspaceCount', {
                      count: g.workspaceIds.length,
                    })}
                  </Badge>
                  <div className="mt-0.5 text-ink-muted">
                    {t('grants.meta', {
                      scope: g.scope,
                      grantedAt: formatDate(g.createdAt),
                    })}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => revokeGrantMutation.mutate(g.id)}
                >
                  {t('grants.revokeAccess')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

    </>
  )
}
