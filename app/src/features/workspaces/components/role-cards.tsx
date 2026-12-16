import type { WorkspaceMemberDto, WorkspaceRole } from '@ktask/contracts'
import { Briefcase, Crown, Eye, type LucideIcon, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ROLE_COLORS, WORKSPACE_ROLE_LIST } from './workspace-roles'

const ICONS: Record<WorkspaceRole, LucideIcon> = {
  WorkspaceOwner: Crown,
  WorkspaceAdmin: ShieldCheck,
  WorkspaceMember: Briefcase,
  WorkspaceStakeholder: Eye,
}

/** A coloured share bar plus one card per role; a card filters the list. */
export function RoleCards({
  members,
  value,
  onChange,
}: {
  members: readonly WorkspaceMemberDto[]
  value: string
  onChange: (role: string) => void
}) {
  const { t } = useTranslation('workspaces')
  const counts = WORKSPACE_ROLE_LIST.map((role) => ({ role, count: members.filter((member) => member.role === role).length }))

  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-extrabold">{t('teams.rolesHeading')}</h3>
      <div className="flex h-3 gap-1" aria-hidden="true">
        {counts.map(({ role, count }) =>
          count ? <span key={role} className="rounded-full" style={{ flexGrow: count, backgroundColor: ROLE_COLORS[role] }} /> : null,
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {counts.map(({ role, count }) => {
          const Icon = ICONS[role]
          const selected = value === role
          return (
            <li key={role}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(selected ? '' : role)}
                className="grid h-full w-full content-start gap-3 rounded-3xl border bg-surface p-4 text-left transition-transform hover:-translate-y-0.5"
                style={{ borderColor: selected ? ROLE_COLORS[role] : 'var(--line)', boxShadow: selected ? `0 0 0 2px ${ROLE_COLORS[role]}` : undefined }}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="grid size-11 place-items-center rounded-2xl" style={{ backgroundColor: `${ROLE_COLORS[role]}22`, color: ROLE_COLORS[role] }}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-bold tabular-nums">
                    {t('teams.peopleCount', { count })}
                  </span>
                </span>
                <span className="text-sm font-extrabold">{t(`roles.${role}`, { defaultValue: role })}</span>
                <span className="text-xs text-text-muted">{t(`teams.roleHints.${role}`)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
