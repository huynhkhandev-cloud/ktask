import { zodResolver } from '@hookform/resolvers/zod'
import {
  type ChangePasswordInput,
  changePasswordSchema,
  OAUTH_PROVIDER_LABELS,
  OAUTH_PROVIDERS,
  type OAuthProvider,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Laptop, Link2, Smartphone, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { authApi, authKeys } from '../api/auth-api'
import { KauthMark } from './provider-button'
import { describeUserAgent } from './describe-user-agent'

const PROVIDER_NAMES = OAUTH_PROVIDER_LABELS
const PROVIDER_TILES: Record<OAuthProvider, string> = {
  google: 'bg-[#4285f4]',
  github: 'bg-[#24292f]',
  kauth: 'bg-[#09090b]',
}

export function SignInMethodsPanel() {
  const { t } = useTranslation('auth')
  const { formatDateTime } = useFormatters()
  const queryClient = useQueryClient()

  const identitiesQuery = useQuery({
    queryKey: authKeys.identities,
    queryFn: () => authApi.listIdentities(),
  })

  const sessionsQuery = useQuery({
    queryKey: authKeys.sessions,
    queryFn: () => authApi.listSessions(),
  })

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: '', next: '' },
  })

  const changePasswordMutation = useMutation({
    mutationFn: (values: ChangePasswordInput) =>
      authApi.changePassword({
        current: values.current || undefined,
        next: values.next,
      }),
    onSuccess: async () => {
      passwordForm.reset()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: authKeys.identities }),
        queryClient.invalidateQueries({ queryKey: authKeys.sessions }),
      ])
    },
  })

  const linkMutation = useMutation({
    mutationFn: (provider: OAuthProvider) => authApi.startProviderLink(provider),
    onSuccess: ({ url }) => {
      window.location.assign(url)
    },
  })

  const unlinkMutation = useMutation({
    mutationFn: (provider: OAuthProvider) => authApi.unlinkProvider(provider),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.identities })
    },
  })

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => authApi.revokeSession(sessionId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.sessions })
    },
  })

  const hasPassword = identitiesQuery.data?.hasPassword ?? true
  const linked = identitiesQuery.data?.identities ?? []
  const available = identitiesQuery.data?.availableProviders ?? []
  const totalMethods = (hasPassword ? 1 : 0) + linked.length

  return (
    <>
      <SettingsCard icon={Link2} title={t('signInMethods.heading')}>
        {unlinkMutation.error && (
          <div>
            <Banner tone="error">
              {translateApiError(unlinkMutation.error, t)}
            </Banner>
          </div>
        )}
        {linkMutation.error && (
          <div>
            <Banner tone="error">{translateApiError(linkMutation.error, t)}</Banner>
          </div>
        )}

        <div className={SETTINGS_LIST}>
          {OAUTH_PROVIDERS.map((provider) => {
            const match = linked.find((item) => item.provider === provider)
            const isConfigured = available.includes(provider)
            return (
              <div
                key={provider}
                className={SETTINGS_ROW}
              >
                {provider === 'kauth' ? (
                  <KauthMark className="size-10 shrink-0" />
                ) : (
                  <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl text-base font-extrabold text-white ${PROVIDER_TILES[provider]}`}>
                    {PROVIDER_NAMES[provider].charAt(0)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">{PROVIDER_NAMES[provider]}</p>
                  <p className="text-xs text-text-muted">
                    {match
                      ? match.email
                        ? t('signInMethods.connectedWithEmail', {
                            email: match.email,
                          })
                        : t('signInMethods.connected')
                      : isConfigured
                        ? t('signInMethods.notConnected')
                        : t('signInMethods.notConfigured')}
                  </p>
                </div>
                {match ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={totalMethods <= 1 || unlinkMutation.isPending}
                    title={
                      totalMethods <= 1
                        ? t('signInMethods.disconnectDisabledHint')
                        : undefined
                    }
                    onClick={() => unlinkMutation.mutate(provider)}
                  >
                    {t('signInMethods.disconnect')}
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!isConfigured || linkMutation.isPending}
                    onClick={() => linkMutation.mutate(provider)}
                  >
                    {t('signInMethods.connect')}
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      </SettingsCard>

      <SettingsCard icon={KeyRound} title={hasPassword ? t('signInMethods.changePasswordHeading') : t('signInMethods.setPasswordHeading')}>
        <div className="grid max-w-md gap-4">
          {changePasswordMutation.isSuccess && (
            <Banner tone="success">
              {t('signInMethods.passwordUpdatedBanner')}
            </Banner>
          )}
          {changePasswordMutation.error && (
            <Banner tone="error">
              {translateApiError(changePasswordMutation.error, t)}
            </Banner>
          )}

          <form
            onSubmit={passwordForm.handleSubmit((values) =>
              changePasswordMutation.mutate(values),
            )}
            className="grid gap-4"
            noValidate
          >
            {hasPassword && (
              <FormField
                id="change-pass-current"
                label={t('fields.currentPassword')}
                error={passwordForm.formState.errors.current?.message}
              >
                <Input
                  id="change-pass-current"
                  type="password"
                  autoComplete="current-password"
                  {...passwordForm.register('current')}
                />
              </FormField>
            )}
            <FormField
              id="change-pass-next"
              label={t('fields.newPassword')}
              hint={t('fields.passwordHint')}
              error={passwordForm.formState.errors.next?.message}
            >
              <Input
                id="change-pass-next"
                type="password"
                autoComplete="new-password"
                {...passwordForm.register('next')}
              />
            </FormField>
            <div>
              <Button type="submit" disabled={changePasswordMutation.isPending}>
                {changePasswordMutation.isPending
                  ? t('signInMethods.saving')
                  : hasPassword
                    ? t('signInMethods.updatePassword')
                    : t('signInMethods.setPassword')}
              </Button>
            </div>
          </form>
        </div>
      </SettingsCard>

      <SettingsCard icon={Laptop} title={t('sessions.heading')}>
        <div className={SETTINGS_LIST}>
          {sessionsQuery.isPending && (
            <p className="py-4 text-sm text-text-muted">{t('sessions.loading')}</p>
          )}
          {sessionsQuery.data?.map((session) => (
            <div
              key={session.id}
              className={SETTINGS_ROW}
            >
              <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl ${session.isCurrent ? 'bg-[#d63a00] text-white' : 'bg-surface-muted text-text-muted'}`}>
                {/Mobile|iPhone|Android/i.test(session.userAgent ?? '') ? <Smartphone className="size-4" /> : <Laptop className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-extrabold" title={session.userAgent ?? undefined}>
                    {session.userAgent ? describeUserAgent(session.userAgent) : t('sessions.browserSession')}
                  </p>
                  {session.isCurrent && (
                    <Badge tone="accent">{t('sessions.current')}</Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-text-muted">
                  {session.ip
                    ? t('sessions.lastActiveWithIp', {
                        ip: session.ip,
                        date: formatDateTime(session.lastSeenAt),
                      })
                    : t('sessions.lastActive', {
                        date: formatDateTime(session.lastSeenAt),
                      })}
                </p>
              </div>
              {!session.isCurrent && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={revokeSessionMutation.isPending}
                  onClick={() => revokeSessionMutation.mutate(session.id)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  {t('sessions.revoke')}
                </Button>
              )}
            </div>
          ))}
        </div>
      </SettingsCard>
    </>
  )
}
