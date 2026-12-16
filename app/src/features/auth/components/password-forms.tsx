import { zodResolver } from '@hookform/resolvers/zod'
import {
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
} from '@ktask/contracts'
import { Lock, Mail } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Banner } from '../../../shared/ui/display'
import { Field, FieldGroup, SubmitButton } from './fields'
import { authApi } from '../api/auth-api'

export function ForgotPasswordForm() {
  const { t } = useTranslation('auth')
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ForgotPasswordInput) => authApi.forgotPassword(values),
  })

  if (mutation.isSuccess) {
    return (
      <div className="grid gap-5">
        <Banner tone="success">{t('forgotPassword.sentBanner')}</Banner>
        <Link
          to="/login"
          className="text-center text-sm font-medium text-accent hover:underline"
        >
          {t('actions.backToSignIn')}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-6">
      {mutation.error && (
        <Banner tone="error">{translateApiError(mutation.error, t)}</Banner>
      )}
      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="grid gap-4"
        noValidate
      >
        <FieldGroup>
          <Field
            id="forgot-email"
            label={t('fields.emailAddress')}
            icon={Mail}
            error={form.formState.errors.email?.message}
            type="email"
            autoComplete="email"
            placeholder={t('fields.emailPlaceholder')}
            {...form.register('email')}
          />
        </FieldGroup>
        <SubmitButton busy={mutation.isPending}>
          {mutation.isPending
            ? t('forgotPassword.sending')
            : t('forgotPassword.submit')}
        </SubmitButton>
      </form>
      <Link to="/login" className="text-center text-sm text-text-muted hover:text-text">
        {t('actions.backToSignIn')}
      </Link>
    </div>
  )
}

export function ResetPasswordForm() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ResetPasswordInput) => authApi.resetPassword(values),
  })

  if (mutation.isSuccess) {
    return (
      <div className="grid gap-5">
        <Banner tone="success">{t('resetPassword.updatedBanner')}</Banner>
        <Link
          to="/login"
          className="submit-pill"
        >
          {t('resetPassword.signInWithNew')}
        </Link>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="grid gap-4">
        <Banner tone="error">{t('resetPassword.missingToken')}</Banner>
        <Link
          to="/forgot-password"
          className="text-center text-sm font-medium text-accent hover:underline"
        >
          {t('resetPassword.requestNewLink')}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-6">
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
            id="reset-password"
            label={t('fields.newPassword')}
            icon={Lock}
            hint={t('fields.passwordHint')}
            error={form.formState.errors.password?.message}
            type="password"
            autoComplete="new-password"
            {...form.register('password')}
            meter
          />
        </FieldGroup>
        <SubmitButton busy={mutation.isPending}>
          {mutation.isPending
            ? t('resetPassword.updating')
            : t('resetPassword.submit')}
        </SubmitButton>
      </form>
    </div>
  )
}
