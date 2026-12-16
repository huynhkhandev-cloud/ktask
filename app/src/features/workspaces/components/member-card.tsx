import type { UpdateMemberRoleInput, WorkspaceMemberDto } from '@ktask/contracts'
import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Avatar, Badge } from '../../../shared/ui/display'
import { Select } from '../../../shared/ui/form-controls'
import { ICON_BUTTON } from '../../../shared/ui/settings-styles'
import { ASSIGNABLE_ROLES, ROLE_COLORS } from './workspace-roles'

export function MemberCard({
  member,
  isSelf,
  canManage,
  busy,
  onRoleChange,
  onRemove,
}: {
  member: WorkspaceMemberDto
  isSelf: boolean
  canManage: boolean
  busy: boolean
  onRoleChange: (role: UpdateMemberRoleInput['role']) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('workspaces')
  const { formatDate } = useFormatters()
  const isOwner = member.role === 'WorkspaceOwner'

  return (
    <li className="grid content-start gap-3 rounded-2xl border border-line border-t-4 bg-surface p-4" style={{ borderTopColor: ROLE_COLORS[member.role] }}>
      <div className="flex items-start gap-3">
        <Link to={`/users/${member.userId}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-accent">
          <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="sm" />
          <span className="grid min-w-0">
            <span className="truncate text-sm font-extrabold">
              {isSelf ? t('teams.memberYou', { name: member.displayName }) : member.displayName}
            </span>
            <span className="truncate text-xs text-text-muted">{member.email}</span>
          </span>
        </Link>
        {canManage && !isOwner && !isSelf && (
          <button type="button" className={`${ICON_BUTTON} hover:!text-red-600`} aria-label={t('teams.removeMemberAria', { name: member.displayName })} disabled={busy} onClick={onRemove}>
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {canManage && !isOwner ? (
          <Select
            aria-label={t('teams.roleForAria', { name: member.displayName })}
            value={member.role}
            disabled={busy}
            onChange={(event) => onRoleChange(event.target.value as UpdateMemberRoleInput['role'])}
            className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold"
          >
            {ASSIGNABLE_ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`roles.${role}`, { defaultValue: role })}
              </option>
            ))}
          </Select>
        ) : (
          <Badge tone={isOwner ? 'accent' : 'neutral'}>{t(`roles.${member.role}`, { defaultValue: member.role })}</Badge>
        )}
        <span className="text-xs text-text-muted">{t('teams.joined', { date: formatDate(member.joinedAt) })}</span>
      </div>
    </li>
  )
}
