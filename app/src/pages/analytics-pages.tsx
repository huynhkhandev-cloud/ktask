import { useTranslation } from 'react-i18next'
import {
  MyPerformanceView,
  OwnerPerformancesView,
} from '../features/analytics'
import { useSession } from '../features/auth'
import { MeasurementPanel } from '../features/metrics'
import { PageHeader } from '../shared/ui/page-header'

export function MyPerformancePage() {
  return <MyPerformanceView />
}

export function OwnerPerformancesPage() {
  return <OwnerPerformancesView />
}

export function GoalsPage() {
  const { t } = useTranslation('metrics')
  const { user } = useSession()
  const isAdmin =
    user?.workspaceRole === 'WorkspaceOwner' ||
    user?.workspaceRole === 'WorkspaceAdmin'

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('page.title')}
        description={t('page.description')}
      />
      <MeasurementPanel scope="Workspace" canManage={isAdmin} />
    </div>
  )
}
