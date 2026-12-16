import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CodeTiles } from '../shared/ui/glass/status-art'
import { STATUS_PRIMARY, StatusScreen } from '../shared/ui/glass/status-screen'

export function NotFoundPage() {
  const { t } = useTranslation(['shell', 'common'])

  return (
    <StatusScreen
      art={<CodeTiles code="404" />}
      title={t('notFound.title')}
      description={t('notFound.description')}
      actions={
        <Link to="/" className={STATUS_PRIMARY}>
          {t('common:errorPage.home')}
        </Link>
      }
    />
  )
}
