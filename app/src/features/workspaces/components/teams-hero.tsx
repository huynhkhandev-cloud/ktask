import type { WorkspaceMemberDto } from '@ktask/contracts'
import { MailPlus, Plus } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../../../shared/ui/button'
import { Avatar } from '../../../shared/ui/display'
import { ROLE_COLORS } from './workspace-roles'

const SEATS = 10
const RADIUS = 88

/** The team around a table: taken seats show a face, free seats invite. */
export function TeamsHero({
  members,
  canInvite,
  onInvite,
}: {
  members: readonly WorkspaceMemberDto[]
  canInvite: boolean
  onInvite: () => void
}) {
  const { t } = useTranslation('workspaces')
  const reduce = useReducedMotion()
  const seats = Math.max(SEATS, Math.min(members.length, 14))
  const solo = members.length <= 1

  return (
    <section className="grid items-center gap-6 rounded-3xl border border-line bg-surface p-5 sm:p-7 md:grid-cols-[14rem_1fr]">
      <div className="relative mx-auto size-56">
        {Array.from({ length: seats }, (_, index) => {
          const angle = (index / seats) * Math.PI * 2 - Math.PI / 2
          const member = members[index]
          return (
            <motion.div
              key={member?.id ?? index}
              initial={reduce ? false : { opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.045, type: 'spring', stiffness: 320, damping: 22 }}
              className="absolute grid size-10 place-items-center"
              style={{ left: 112 - 20 + Math.cos(angle) * RADIUS, top: 112 - 20 + Math.sin(angle) * RADIUS }}
            >
              {member ? (
                <Link
                  to={`/users/${member.userId}`}
                  title={member.displayName}
                  aria-label={member.displayName}
                  className="grid size-10 place-items-center rounded-full border-2 bg-surface transition-transform hover:scale-125"
                  style={{ borderColor: ROLE_COLORS[member.role] }}
                >
                  <Avatar id={member.userId} name={member.displayName} src={member.avatarUrl} size="sm" />
                </Link>
              ) : canInvite ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  title={t('teams.hero.inviteSlot')}
                  onClick={onInvite}
                  className="grid size-8 place-items-center rounded-full border-2 border-dashed border-accent/40 text-accent transition-transform hover:scale-125 hover:border-accent"
                >
                  <Plus className="size-3.5" />
                </button>
              ) : (
                <span className="size-8 rounded-full border-2 border-dashed border-line" />
              )}
            </motion.div>
          )
        })}
        <p className="absolute inset-0 m-auto grid size-24 place-content-center text-center">
          <span className="bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] bg-clip-text text-6xl font-extrabold tracking-tighter text-transparent tabular-nums">
            {members.length}
          </span>
        </p>
      </div>

      <div className="grid justify-items-start gap-3 max-md:justify-items-center max-md:text-center">
        <h3 className="text-2xl font-extrabold tracking-tight">
          {solo ? t('teams.hero.solo') : t('teams.hero.title', { count: members.length })}
        </h3>
        <p className="max-w-md text-sm text-text-muted">{solo ? t('teams.hero.soloHint') : t('teams.hero.hint')}</p>
        {canInvite && (
          <Button onClick={onInvite}>
            <MailPlus className="size-4" aria-hidden="true" />
            {t('teams.inviteMember')}
          </Button>
        )}
      </div>
    </section>
  )
}
