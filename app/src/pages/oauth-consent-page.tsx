import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { OAuthConsentView } from '../features/mcp'

export function OAuthConsentPage() {
  const { t } = useTranslation('mcp')
  const [params] = useSearchParams()
  const requestId = params.get('requestId') ?? ''
  return (
    <section className="py-10" aria-label={t('oauth.pageAria')}>
      <OAuthConsentView requestId={requestId} />
    </section>
  )
}
