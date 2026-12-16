import { zodResolver } from '@hookform/resolvers/zod'
import { type RegisterInput, registerSchema } from '@ktask/contracts'
import { AtSign, Lock, Mail, Smile } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { resetUnauthorizedLatch } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Banner } from '../../../shared/ui/display'
import { Field, FieldGroup, SubmitButton } from './fields'
import { authApi, authKeys } from '../api/auth-api'

function safeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard'
  return raw
}

export function RegisterForm() {
  const { t } = useTranslation('auth')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // Coming from an invitation: start with the invited address, the only one that can join.
  const invitedEmail = (useLocation().state as { email?: string } | null)?.email ?? ''
  const queryClient = useQueryClient()
  const returnTo = safeReturnTo(params.get('returnTo'))

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: '',
      email: invitedEmail,
      displayName: '',
      password: '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: RegisterInput) => authApi.register(values),
    onSuccess: async () => {
      resetUnauthorizedLatch()
      await queryClient.invalidateQueries({ queryKey: authKeys.me })
      void navigate(returnTo, { replace: true })
    },
  })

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
            id="reg-display-name"
            label={t('fields.displayName')}
            icon={Smile}
            error={form.formState.errors.displayName?.message}
            type="text"
            autoComplete="name"
            placeholder={t('fields.displayNamePlaceholder')}
            {...form.register('displayName')}
          />

          <Field
            id="reg-username"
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
            id="reg-email"
            label={t('fields.email')}
            icon={Mail}
            error={form.formState.errors.email?.message}
            type="email"
            autoComplete="email"
            placeholder={t('register.emailPlaceholder')}
            {...form.register('email')}
          />

          <Field
            id="reg-password"
            label={t('fields.password')}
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
          {mutation.isPending ? t('register.creating') : t('register.submit')}
        </SubmitButton>
      </form>

    </div>
  )
}
