import { useMutation, useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Select } from '../../../shared/ui/form-controls'
import { mcpApi, mcpKeys } from '../api/mcp-api'

export function OAuthConsentView({ requestId }: { requestId: string }) {
  const { t } = useTranslation('mcp')
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null)
  const [defaultWsId, setDefaultWsId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const reqQuery = useQuery({
    queryKey: mcpKeys.consentRequest(requestId),
    queryFn: () => mcpApi.getOAuthConsentRequest(requestId),
    enabled: Boolean(requestId),
  })

  const data = reqQuery.data
  const workspaces = data?.workspaces ?? []
  const effectiveSelected =
    selectedIds ?? (workspaces.length > 0 ? [workspaces[0].id] : [])
  const effectiveDefault =
    defaultWsId && effectiveSelected.includes(defaultWsId)
      ? defaultWsId
      : effectiveSelected[0] ?? ''

  const decideMutation = useMutation({
    mutationFn: (approved: boolean) =>
      mcpApi.decideOAuthConsent(requestId, {
        approved,
        workspaceIds: approved ? effectiveSelected : [],
        defaultWorkspaceId: approved ? effectiveDefault || null : null,
      }),
    onSuccess: ({ redirectUrl }) => {
      window.location.assign(redirectUrl)
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof ApiError
          ? translateApiError(err, t)
          : t('oauth.errors.decisionFailed'),
      )
    },
  })

  if (!requestId) {
    return (
      <Banner tone="error">{t('oauth.errors.missingRequestId')}</Banner>
    )
  }

  if (reqQuery.isLoading) {
    return <p className="text-sm text-ink-muted">{t('oauth.loading')}</p>
  }

  if (reqQuery.isError || !data) {
    return (
      <Banner tone="error">
        {reqQuery.error instanceof ApiError
          ? translateApiError(reqQuery.error, t)
          : t('oauth.errors.invalidOrExpired')}
      </Banner>
    )
  }

  const toggleWorkspace = (id: string) => {
    const next = effectiveSelected.includes(id)
      ? effectiveSelected.filter((x) => x !== id)
      : [...effectiveSelected, id]
    setSelectedIds(next)
    if (next.length > 0 && !next.includes(effectiveDefault)) {
      setDefaultWsId(next[0])
    }
  }

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-line bg-surface p-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-accent" />
        <h1 className="text-lg font-semibold text-ink">
          {t('oauth.title', { clientName: data.request.clientName })}
        </h1>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        <Trans
          ns="mcp"
          i18nKey="oauth.description"
          values={{ scope: data.request.scope }}
          components={{ badge: <Badge tone="neutral">{null}</Badge> }}
        />
      </p>

      {errorMsg && (
        <div className="mt-4">
          <Banner tone="error">{errorMsg}</Banner>
        </div>
      )}

      <div className="mt-5 grid gap-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {t('oauth.chooseWorkspaces')}
        </div>
        <div className="divide-y divide-line rounded-lg border border-line">
          {workspaces.map((ws) => (
            <label
              key={ws.id}
              className="flex cursor-pointer items-center justify-between p-3 text-sm"
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={effectiveSelected.includes(ws.id)}
                  onChange={() => toggleWorkspace(ws.id)}
                />
                <span className="font-medium text-ink">{ws.name}</span>
              </span>
              <Badge tone="neutral">
                {t(`oauth.roles.${ws.role}`, { defaultValue: ws.role })}
              </Badge>
            </label>
          ))}
        </div>

        <FormField
          id="oauth-default-ws"
          label={t('oauth.defaultWorkspaceLabel')}
        >
          <Select
            id="oauth-default-ws"
            value={effectiveDefault}
            onChange={(e) => setDefaultWsId(e.target.value)}
            disabled={effectiveSelected.length === 0}
          >
            {workspaces
              .filter((w) => effectiveSelected.includes(w.id))
              .map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
          </Select>
        </FormField>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={decideMutation.isPending}
          onClick={() => decideMutation.mutate(false)}
        >
          {t('oauth.actions.deny')}
        </Button>
        <Button
          type="button"
          disabled={decideMutation.isPending}
          onClick={() => {
            setErrorMsg(null)
            decideMutation.mutate(true)
          }}
        >
          {t('oauth.actions.approve')}
        </Button>
      </div>
    </div>
  )
}
