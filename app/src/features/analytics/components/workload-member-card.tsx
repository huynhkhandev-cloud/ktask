import type { LoadLevel, MemberWorkloadDto } from '@ktask/contracts'
import { useTranslation } from 'react-i18next'
import { Avatar, Badge } from '../../../shared/ui/display'

const LOAD: Record<LoadLevel, { tone: 'neutral' | 'success' | 'warning' | 'danger'; color: string }> = {
  idle: { tone: 'neutral', color: '#94a3b8' },
  balanced: { tone: 'success', color: '#15803d' },
  atCapacity: { tone: 'warning', color: '#b45309' },
  overloaded: { tone: 'danger', color: '#dc2626' },
}

export function MemberCard({ member }: { member: MemberWorkloadDto }) {
  const { t } = useTranslation('analytics')
  const load = LOAD[member.loadLevel]
  const percent = member.wipCap > 0 ? Math.min(100, (member.inProgressCount / member.wipCap) * 100) : 0
  const facts = [
    [t('workload.team.open'), t('workload.team.openValue', { count: member.openCount, points: member.storyPoints })],
    [t('workload.team.overdue'), String(member.overdueCount)],
    [t('workload.team.blocked'), String(member.blockedCount)],
  ] as const

  return (
    <li className="grid content-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="sm" />
        <div className="grid min-w-0 flex-1">
          <span className="truncate text-sm font-extrabold">{member.displayName}</span>
          <span className="text-xs text-text-muted">{t('workload.team.estimated', { hours: member.estimatedHours })}</span>
        </div>
        <Badge tone={load.tone}>{t(`loadLevels.${member.loadLevel}`, { defaultValue: member.loadLevel })}</Badge>
      </div>

      <div className="grid gap-1.5">
        <p className="flex justify-between text-xs">
          <span className="text-text-muted">{t('workload.team.wip')}</span>
          <span className="font-bold tabular-nums">
            {member.inProgressCount} / {member.wipCap}
          </span>
        </p>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
          <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: load.color }} />
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-xs">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-surface-muted px-2.5 py-2">
            <dt className="text-text-muted">{label}</dt>
            <dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}
