import { useTranslation } from 'react-i18next'
import { ReportsView } from '../features/queries'
import { PageHeader } from '../shared/ui/page-header'

export function WorkspaceReportsPage() {
  const { t } = useTranslation('queries')

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('reportsPage.title')}
        description={t('reportsPage.description')}
      />
      <ReportsView />
    </div>
  )
}
