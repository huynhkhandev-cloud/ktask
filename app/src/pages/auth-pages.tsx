import { Outlet, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  AuthLayout,
  ChooseUsernameForm,
  ForgotPasswordForm,
  ResetPasswordForm,
  VerifyEmailView,
} from '../features/auth'
import { InviteAcceptPanel } from '../features/workspaces'

/** Sign-in and registration share one mounted screen, so only the form changes
 * when you switch between them. */
export function AccountPage() {
  const { t } = useTranslation('auth')
  const page = useLocation().pathname === '/register' ? 'register' : 'login'

  return (
    <AuthLayout title={t(`pages.${page}.title`)} subtitle={t(`pages.${page}.subtitle`)}>
      <Outlet />
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const { t } = useTranslation('auth')
  return (
    <AuthLayout
      title={t('pages.forgotPassword.title')}
      subtitle={t('pages.forgotPassword.subtitle')}
    >
      <ForgotPasswordForm />
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const { t } = useTranslation('auth')
  return (
    <AuthLayout
      title={t('pages.resetPassword.title')}
      subtitle={t('pages.resetPassword.subtitle')}
    >
      <ResetPasswordForm />
    </AuthLayout>
  )
}

export function VerifyEmailPage() {
  const { t } = useTranslation('auth')
  return (
    <AuthLayout
      title={t('pages.verifyEmail.title')}
      subtitle={t('pages.verifyEmail.subtitle')}
    >
      <VerifyEmailView />
    </AuthLayout>
  )
}

export function ChooseUsernamePage() {
  const { t } = useTranslation('auth')
  return (
    <AuthLayout
      title={t('pages.chooseUsername.title')}
      subtitle={t('pages.chooseUsername.subtitle')}
    >
      <ChooseUsernameForm />
    </AuthLayout>
  )
}

export function InvitePage() {
  const { t } = useTranslation('auth')
  return (
    <AuthLayout
      title={t('pages.invite.title')}
      subtitle={t('pages.invite.subtitle')}
    >
      <InviteAcceptPanel />
    </AuthLayout>
  )
}
