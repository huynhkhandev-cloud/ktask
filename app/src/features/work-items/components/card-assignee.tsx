import type { ProjectMemberDto, WorkItemSummaryDto } from '@ktask/contracts'
import { Check, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '../../../shared/ui/display'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../shared/ui/dropdown-menu'

/** Who does the card, changeable in place. */
export function CardAssignee({
  item,
  members,
  canWrite,
  onAssign,
}: {
  item: WorkItemSummaryDto
  members: ProjectMemberDto[]
  canWrite: boolean
  onAssign: (assigneeId: string | null) => void
}) {
  const { t } = useTranslation('workItems')
  const name = item.assigneeId ? item.assigneeName : null
  const face = name ? (
    <Avatar id={item.assigneeId!} name={name} src={item.assigneeAvatar} size="sm" />
  ) : (
    <span className="grid size-7 place-items-center rounded-full border border-dashed border-text-muted/60 text-text-muted">
      <UserPlus className="size-3.5" aria-hidden="true" />
    </span>
  )
  const text = <span className="max-w-28 truncate">{name ?? t('fields.unassigned')}</span>
  const row = 'flex min-w-0 items-center gap-2 text-xs font-bold text-text-muted'

  if (!canWrite) {
    return (
      <span className={row}>
        {face}
        {text}
      </span>
    )
  }

  return (
    // Keeps a press on the menu (and its portal) from starting a card drag.
    <span className="min-w-0" onPointerDown={(e) => e.stopPropagation()}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={t('assignAria', { key: item.key })}
          className={`${row} cursor-pointer rounded-full pr-2 hover:bg-surface-muted hover:text-text`}
        >
          {face}
          {text}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-64 overflow-y-auto">
          <DropdownMenuItem onSelect={() => onAssign(null)}>
            <UserPlus className="size-4 text-text-muted" aria-hidden="true" />
            {t('fields.unassigned')}
          </DropdownMenuItem>
          {members.map((member) => (
            <DropdownMenuItem key={member.userId} onSelect={() => onAssign(member.userId)}>
              <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="sm" />
              {member.displayName}
              {member.userId === item.assigneeId && <Check className="ml-auto size-3.5 text-accent" aria-hidden="true" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )
}
