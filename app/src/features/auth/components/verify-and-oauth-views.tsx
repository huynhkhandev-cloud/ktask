import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CompleteOAuthRegistrationInput,
  completeOAuthRegistrationSchema,
} from '@ktask/contracts'
import { AtSign, Smile } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { resetUnauthorizedLatch } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Banner } from '../../../shared/ui/display'
import { Field, FieldGroup, SubmitButton } from './fields'
import { authApi, authKeys } from '../api/auth-api'

export function VerifyEmailView() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const token = params.get('token') ?? ''
  const started = useRef(false)

  const mutation = useMutation({
    mutationFn: (rawToken: string) => authApi.verifyEmail({ token: rawToken }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.me })
    },
  })

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    mutation.mutate(token)
  }, [token, mutation])

  if (!token) {
    return (
      <div className="grid gap-4">
        <Banner tone="error">{t('verifyEmail.missingToken')}</Banner>
        <Link to="/dashboard" className="text-sm font-medium text-accent hover:underline">
          {t('actions.goToDashboard')}
        </Link>
      </div>
    )
  }

  if (mutation.isPending) {
    return <Banner tone="info">{t('verifyEmail.verifying')}</Banner>
  }

  if (mutation.isError) {
    return (
      <div className="grid gap-4">
        <Banner tone="error">{translateApiError(mutation.error, t)}</Banner>
        <Link to="/login" className="text-sm font-medium text-accent hover:underline">
          {t('actions.backToSignIn')}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      <Banner tone="success">
        <Trans
          i18nKey="verifyEmail.verifiedBanner"
          ns="auth"
          values={{ email: mutation.data?.email ?? '' }}
          components={{ strong: <strong /> }}
        />
      </Banner>
      <Link
        to="/dashboard"
        className="border border-accent bg-accent px-4 py-2 text-center text-sm font-medium text-white hover:bg-accent-strong"
      >
        {t('verifyEmail.continueToKtask')}
      </Link>
    </div>
  )
}

export function ChooseUsernameForm() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const token = params.get('token') ?? ''

  const pendingQuery = useQuery({
    queryKey: authKeys.oauthPending('register', token),
    queryFn: () => authApi.getOAuthPending('register', token),
    enabled: Boolean(token),
    retry: false,
  })

  const form = useForm<CompleteOAuthRegistrationInput>({
    resolver: zodResolver(completeOAuthRegistrationSchema),
    defaultValues: { token, username: '', displayName: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: CompleteOAuthRegistrationInput) =>
      authApi.completeOAuthRegistration(values),
    onSuccess: async (res) => {
      resetUnauthorizedLatch()
      await queryClient.invalidateQueries({ queryKey: authKeys.me })
      const dest =
        res.returnTo.startsWith('/') && !res.returnTo.startsWith('//')
          ? res.returnTo
          : '/dashboard'
      void navigate(dest, { replace: true })
    },
  })

  if (!token || pendingQuery.isError) {
    return (
      <div className="grid gap-4">
        <Banner tone="error">{t('chooseUsername.sessionExpired')}</Banner>
        <Link to="/login" className="text-sm font-medium text-accent hover:underline">
          {t('actions.backToSignIn')}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      {pendingQuery.data?.email && (
        <Banner tone="info">
          <Trans
            i18nKey="chooseUsername.signingUpAs"
            ns="auth"
            values={{ email: pendingQuery.data.email }}
            components={{ strong: <strong /> }}
          />
        </Banner>
      )}
      {mutation.error && (
        <Banner tone="error">{translateApiError(mutation.error, t)}</Banner>
      )}

      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="grid gap-4"
        noValidate
      >
        <input type="hidden" {...form.register('token')} />
        <FieldGroup>
          <Field
            id="choose-username"
            label={t('fields.username')}
            icon={AtSign}
            hint={t('fields.usernameHint')}
            error={form.formState.errors.username?.message}
            type="text"
            autoComplete="username"
            placeholder={t('fields.usernamePlaceholder')}
            {...form.register('username')}
          />
          <Field
            id="choose-display-name"
            label={t('fields.displayName')}
            icon={Smile}
            error={form.formState.errors.displayName?.message}
            type="text"
            placeholder={
            pendingQuery.data?.suggestedDisplayName ??
            t('chooseUsername.displayNamePlaceholder')
            }
            {...form.register('displayName')}
          />
        </FieldGroup>
        <SubmitButton busy={mutation.isPending}>
          {mutation.isPending ? t('register.creating') : t('chooseUsername.submit')}
        </SubmitButton>
      </form>
    </div>
  )
}
