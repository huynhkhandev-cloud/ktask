import { zodResolver } from '@hookform/resolvers/zod'
import {
  confirmOAuthLinkSchema,
  ERROR_CODES,
  type LoginInput,
  loginSchema,
  type OAuthProvider,
} from '@ktask/contracts'
import { Lock, UserRound } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError, resetUnauthorizedLatch } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Banner } from '../../../shared/ui/display'
import { Field, FieldGroup, SubmitButton } from './fields'
import { authApi, authKeys } from '../api/auth-api'
import { ProviderButton } from './provider-button'

const OAUTH_ERROR_KEYS: Record<string, string> = {
  provider_cancelled: 'oauthErrors.providerCancelled',
  [ERROR_CODES.emailAlreadyUsed]: 'oauthErrors.emailAlreadyUsed',
  [ERROR_CODES.emailUnverified]: 'oauthErrors.emailUnverified',
  account_inactive: 'oauthErrors.accountInactive',
}

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  google: 'Google',
  github: 'GitHub',
}

function safeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard'
  return raw
}

export function LoginForm() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const returnTo = safeReturnTo(params.get('returnTo'))
  const linkToken = params.get('linkToken')
  const urlError = params.get('error')

  const providersQuery = useQuery({
    queryKey: authKeys.providers,
    queryFn: () => authApi.providers(),
    staleTime: 300_000,
  })

  const pendingLinkQuery = useQuery({
    queryKey: authKeys.oauthPending('link', linkToken ?? ''),
    queryFn: () => authApi.getOAuthPending('link', linkToken ?? ''),
    enabled: Boolean(linkToken),
    retry: false,
  })

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  })

  const linkForm = useForm<{ password: string }>({
    resolver: zodResolver(confirmOAuthLinkSchema.pick({ password: true })),
    defaultValues: { password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginInput) => authApi.login(values),
    onSuccess: async () => {
      resetUnauthorizedLatch()
      await queryClient.invalidateQueries({ queryKey: authKeys.me })
      void navigate(returnTo, { replace: true })
    },
  })

  const confirmLinkMutation = useMutation({
    mutationFn: (password: string) =>
      authApi.confirmOAuthLink({ token: linkToken ?? '', password }),
    onSuccess: async (res) => {
      resetUnauthorizedLatch()
      await queryClient.invalidateQueries({ queryKey: authKeys.me })
      void navigate(safeReturnTo(res.returnTo), { replace: true })
    },
  })

  if (linkToken) {
    const providerName = pendingLinkQuery.data?.provider
      ? PROVIDER_LABELS[pendingLinkQuery.data.provider]
      : t('login.yourProvider')

    return (
      <div className="grid gap-5">
        <Banner tone="info">
          <Trans
            i18nKey="login.linkBanner"
            ns="auth"
            values={{
              email: pendingLinkQuery.data?.email ?? t('login.thisEmail'),
              provider: providerName,
            }}
            components={{ strong: <strong /> }}
          />
        </Banner>
        {confirmLinkMutation.error && (
          <Banner tone="error">
            {translateApiError(confirmLinkMutation.error, t)}
          </Banner>
        )}
        <form
          onSubmit={linkForm.handleSubmit((values) =>
            confirmLinkMutation.mutate(values.password),
          )}
          className="grid gap-4"
          noValidate
        >
        <FieldGroup>
          <Field
            id="confirm-link-password"
            label={t('fields.password')}
            icon={Lock}
            error={linkForm.formState.errors.password?.message}
            type="password"
            autoComplete="current-password"
            {...linkForm.register('password')}
          />
        </FieldGroup>
          <SubmitButton busy={confirmLinkMutation.isPending}>
            {confirmLinkMutation.isPending
              ? t('login.linking')
              : t('login.linkSubmit', { provider: providerName })}
          </SubmitButton>
        </form>
        <Link to="/login" className="text-center text-sm text-text-muted hover:text-text">
          {t('actions.backToSignIn')}
        </Link>
      </div>
    )
  }

  const loginError = loginMutation.error
  const isLocked =
    loginError instanceof ApiError && loginError.code === ERROR_CODES.accountLocked
  const availableProviders = providersQuery.data?.providers ?? []
  const urlErrorKey = urlError ? OAUTH_ERROR_KEYS[urlError] : undefined

  return (
    <div className="grid gap-6">
      {urlErrorKey && <Banner tone="warning">{t(urlErrorKey)}</Banner>}
      {loginError && (
        <Banner tone={isLocked ? 'warning' : 'error'}>
          {translateApiError(loginError, t)}
        </Banner>
      )}

      <form
        onSubmit={loginForm.handleSubmit((values) => loginMutation.mutate(values))}
        className="grid gap-4"
        noValidate
      >
        <FieldGroup>
          <Field
            id="login-identifier"
            label={t('fields.identifier')}
            icon={UserRound}
            error={loginForm.formState.errors.identifier?.message}
            type="text"
            autoComplete="username"
            placeholder={t('login.identifierPlaceholder')}
            {...loginForm.register('identifier')}
          />

          <Field
            id="login-password"
            label={t('fields.password')}
            icon={Lock}
            error={loginForm.formState.errors.password?.message}
            type="password"
            autoComplete="current-password"
            {...loginForm.register('password')}
          />
        </FieldGroup>

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs text-text-muted underline-offset-4 hover:text-accent hover:underline"
          >
            {t('login.forgotPassword')}
          </Link>
        </div>

        <SubmitButton busy={loginMutation.isPending}>
          {loginMutation.isPending ? t('login.signingIn') : t('login.submit')}
        </SubmitButton>
      </form>

      {availableProviders.length > 0 && (
        <div className="grid gap-3">
          <div className="flex items-center gap-3 text-xs text-text-muted uppercase">
            <span className="h-px flex-1 bg-line" />
            <span>{t('login.orContinueWith')}</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className={availableProviders.length > 1 ? 'grid grid-cols-2 gap-2' : 'grid'}>
            {availableProviders.map((provider) => {
              const label = t('login.continueWithProvider', { provider: PROVIDER_LABELS[provider] })
              return (
                <ProviderButton
                  key={provider}
                  provider={provider}
                  href={authApi.oauthStartUrl(provider, returnTo)}
                  label={label}
                  text={availableProviders.length > 1 ? PROVIDER_LABELS[provider] : label}
                />
              )
            })}
          </div>
        </div>
      )}

    </div>
  )
}
