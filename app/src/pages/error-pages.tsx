import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { BrokenLink, CodeTiles } from '../shared/ui/glass/status-art'
import { STATUS_PRIMARY, STATUS_SECONDARY, StatusScreen } from '../shared/ui/glass/status-screen'

const REASONS = ['provider_config', 'provider_unavailable', 'sign_in_failed'] as const

/** Where a failed Google or GitHub sign-in lands. */
export function SignInErrorPage() {
  const { t } = useTranslation('common')
  const [params] = useSearchParams()
  // Only known reasons are shown; anything else in the address is ignored.
  const reason = REASONS.find((known) => known === params.get('reason')) ?? 'sign_in_failed'

  return (
    <StatusScreen
      art={<BrokenLink />}
      title={t('errorPage.signIn.title')}
      description={t(`errorPage.signIn.${reason}`)}
      actions={
        <>
          <Link to="/login" className={STATUS_PRIMARY}>
            {t('errorPage.back')}
          </Link>
          <Link to="/" className={STATUS_SECONDARY}>
            {t('errorPage.home')}
          </Link>
        </>
      }
    />
  )
}

/** Replaces the router's raw stack trace when a screen throws. */
export function CrashPage() {
  const { t } = useTranslation('common')

  return (
    <StatusScreen
      art={<CodeTiles code="500" />}
      title={t('errorPage.crash.title')}
      description={t('errorPage.crash.body')}
      actions={
        <>
          <button type="button" onClick={() => window.location.reload()} className={STATUS_PRIMARY}>
            {t('errorPage.retry')}
          </button>
          <a href="/" className={STATUS_SECONDARY}>
            {t('errorPage.home')}
          </a>
        </>
      }
    />
  )
}
