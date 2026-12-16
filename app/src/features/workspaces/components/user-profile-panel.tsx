import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, AtSign, CalendarDays, Check, Copy, Hourglass, Mail, UserX } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Avatar, Badge } from '../../../shared/ui/display'
import { EmptyState } from '../../../shared/ui/empty-state'
import { PageHeader } from '../../../shared/ui/page-header'
import { useSession } from '../../auth'
import { workspaceKeys, workspacesApi } from '../api/workspaces-api'
import { ROLE_COLORS } from './workspace-roles'

const DAY_MS = 86_400_000

export function UserProfilePanel({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('workspaces')
  const { formatDate } = useFormatters()
  const { userId = '' } = useParams()
  const { user } = useSession()
  const workspaceId = user?.currentWorkspaceId ?? null
  const reduce = useReducedMotion()
  const [now] = useState(() => Date.now())
  const [copied, setCopied] = useState(false)

  const query = useQuery({
    queryKey: workspaceKeys.userProfile(workspaceId, userId),
    queryFn: () => workspacesApi.getUserProfile(userId),
    enabled: Boolean(workspaceId && userId),
    retry: false,
  })

  if (query.isPending) {
    return (
      <>
        <PageHeader
          title={t('memberProfile.title')}
          description={t('memberProfile.loadingDescription')}
        />
      </>
    )
  }

  if (query.isError || !query.data) {
    return (
      <>
        <PageHeader
          title={t('memberProfile.title')}
          description={t('memberProfile.description')}
        />
        <EmptyState
          icon={UserX}
          title={t('memberProfile.notFoundTitle')}
          hint={t('memberProfile.notFoundHint')}
        />
      </>
    )
  }

  const profile = query.data
  const color = ROLE_COLORS[profile.workspaceRole]
  const days = Math.max(0, Math.floor((now - new Date(profile.joinedAt).getTime()) / DAY_MS))
  const facts = [
    { icon: Mail, label: t('memberProfile.email'), value: profile.email },
    { icon: AtSign, label: t('memberProfile.username'), value: profile.username },
    { icon: CalendarDays, label: t('memberProfile.joined'), value: formatDate(profile.joinedAt) },
    { icon: Hourglass, label: t('memberProfile.tenure'), value: t('memberProfile.days', { count: days }) },
  ]

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <motion.div
      key={profile.id}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="grid min-w-0 gap-4"
    >
      <Link to="/teams" className="inline-flex items-center gap-2 justify-self-start text-sm font-bold text-text-muted hover:text-accent">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('memberProfile.back')}
      </Link>

      <section className="lg lg-strong overflow-hidden rounded-[28px]">
        <div
          aria-hidden="true"
          className="h-36"
          style={{ background: `radial-gradient(120% 160% at 10% 0%, ${color}, transparent 70%), radial-gradient(90% 140% at 95% 10%, #ff9a56aa, transparent 65%), ${color}22` }}
        />
        <div className="grid gap-5 p-5 pt-0 sm:p-7 sm:pt-0">
          <div className="-mt-12 flex flex-wrap items-end gap-4">
            <span className="grid size-28 place-items-center rounded-full border-4 bg-surface" style={{ borderColor: color }}>
              <span className="scale-150">
                <Avatar id={profile.id} name={profile.displayName} src={profile.avatarUrl} size="lg" />
              </span>
            </span>
            <div className="grid min-w-0 flex-1 basis-56 gap-1.5">
              <h1 className="truncate text-3xl font-extrabold tracking-tighter">{profile.displayName}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{t(`roles.${profile.workspaceRole}`, { defaultValue: profile.workspaceRole })}</Badge>
                <Badge tone={profile.isActive ? 'success' : 'neutral'}>
                  {profile.isActive ? t('memberProfile.active') : t('memberProfile.inactive')}
                </Badge>
                {user?.id === profile.id && <Badge>{t('memberProfile.you')}</Badge>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyEmail(profile.email)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold hover:border-accent"
              >
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                <span aria-live="polite">{copied ? t('memberProfile.copied') : t('memberProfile.copy')}</span>
              </button>
              {user?.id === profile.id && (
                <Link to="/settings" className="inline-flex items-center rounded-full bg-[#d63a00] px-4 py-2 text-sm font-bold text-white hover:bg-[#b83200]">
                  {t('memberProfile.editProfile')}
                </Link>
              )}
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: `${color}22`, color }}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="grid min-w-0">
                  <dt className="text-xs text-text-muted">{label}</dt>
                  <dd className="truncate text-sm font-extrabold">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {children}
    </motion.div>
  )
}
