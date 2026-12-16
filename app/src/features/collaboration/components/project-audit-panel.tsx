import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { useProjectContext } from '../../projects'
import { Badge, Banner } from '../../../shared/ui/display'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { collaborationApi, collaborationKeys } from '../api/collaboration-api'

export function ProjectAuditPanel() {
  const { t } = useTranslation('collaboration')
  const { formatDateTime } = useFormatters()
  const { project, hasPermission, workspaceId } = useProjectContext()
  const canAudit = hasPermission('AuditRead')

  const auditQuery = useQuery({
    queryKey: collaborationKeys.projectAudit(workspaceId, project.id),
    queryFn: () => collaborationApi.listProjectAudit(project.id, 0, 100),
    enabled: Boolean(workspaceId && canAudit),
  })

  if (!canAudit) {
    return (
      <Banner tone="warning">
        {t('audit.permissionRequired')}
      </Banner>
    )
  }

  return (
    <SettingsCard
      icon={ShieldCheck}
      title={t('audit.projectTitle')}
      description={
        auditQuery.data?.retentionDays
          ? t('audit.projectDescriptionWithRetention', { days: auditQuery.data.retentionDays })
          : t('audit.projectDescription')
      }
      aside={<Badge>{t('audit.entriesCount', { count: auditQuery.data?.total ?? 0 })}</Badge>}
    >
      {auditQuery.isPending ? (
        <p className="text-sm text-text-muted">{t('audit.loading')}</p>
      ) : (auditQuery.data?.items ?? []).length === 0 ? (
        <p className="text-sm text-text-muted">{t('audit.empty')}</p>
      ) : (
        <ul className="grid max-h-[36rem] gap-2 overflow-y-auto rounded-2xl bg-surface-muted p-3 text-xs">
          {(auditQuery.data?.items ?? []).map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>
                  {t(`audit.entities.${entry.entityType}`, {
                    defaultValue: entry.entityType,
                  })}
                </Badge>
                <Badge tone="accent">
                  {t(`audit.actions.${entry.action}`, {
                    defaultValue: entry.action,
                  })}
                </Badge>
                <span className="font-medium">{entry.actorName}</span>
                <span>{entry.summary}</span>
              </div>
              <span className="text-text-muted tabular-nums">
                {formatDateTime(entry.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SettingsCard>
  )
}
