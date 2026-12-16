import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, CircleCheck, Clock, Link2Off, LogOut, type LucideIcon, Mail, ShieldCheck } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { reloadIntoWorkspace } from '../../../shared/lib/workspace-storage'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { authApi, useSession } from '../../auth'
import { workspaceKeys, workspacesApi } from '../api/workspaces-api'

const PRIMARY = 'flex items-center justify-center gap-2 rounded-full bg-[#d63a00] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#d63a00]/25 transition-transform hover:-translate-y-0.5'

/** The invitation cannot be used any more: say why, and offer the way on. */
function Outcome({ icon: Icon, color, children, action }: { icon: LucideIcon; color: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <span className="grid size-16 place-items-center rounded-3xl" style={{ backgroundColor: `${color}22`, color }}>
        <Icon className="size-8" aria-hidden="true" />
      </span>
      <p className="text-sm">{children}</p>
      {action}
    </div>
  )
}

export function InviteAcceptPanel() {
  const { t } = useTranslation('workspaces')
  const { formatDate } = useFormatters()
  const { token = '' } = useParams()
  const { user, isPending: sessionLoading } = useSession()
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()

  const previewQuery = useQuery({
    queryKey: workspaceKeys.invitationPreview(token),
    queryFn: () => workspacesApi.previewInvitation(token),
    enabled: Boolean(token),
    retry: false,
  })

  const acceptMutation = useMutation({
    mutationFn: () => workspacesApi.acceptInvitation({ token }),
    onSuccess: (workspace) => {
      reloadIntoWorkspace(workspace.id, '/dashboard')
    },
  })

  // Signing out stays on this page, so the same link can be opened with another account.
  const signOutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => queryClient.resetQueries(),
  })

  if (previewQuery.isPending || sessionLoading) {
    return <Banner tone="info">{t('invite.loading')}</Banner>
  }

  if (previewQuery.isError || !previewQuery.data) {
    return (
      <Outcome icon={Link2Off} color="#dc2626" action={<Link to="/login" className={PRIMARY}>{t('invite.goToSignIn')}</Link>}>
        {t('invite.invalidOrRevoked')}
      </Outcome>
    )
  }

  const inv = previewQuery.data
  const returnTo = encodeURIComponent(`/invite/${token}`)

  if (inv.accepted) {
    return (
      <Outcome icon={CircleCheck} color="#15915f" action={<Link to="/dashboard" className={PRIMARY}>{t('invite.openKtask')}</Link>}>
        <Trans i18nKey="invite.alreadyAccepted" ns="workspaces" values={{ workspace: inv.workspaceName }} components={{ strong: <strong /> }} />
      </Outcome>
    )
  }

  if (inv.expired) {
    return (
      <Outcome icon={Clock} color="#d97706">
        <Trans i18nKey="invite.expired" ns="workspaces" values={{ workspace: inv.workspaceName, date: formatDate(inv.expiresAt) }} components={{ strong: <strong /> }} />
      </Outcome>
    )
  }

  const emailMatches = user?.email.toLowerCase() === inv.email.toLowerCase()
  const details = [
    { icon: Mail, label: t('invite.email'), value: inv.email },
    { icon: ShieldCheck, label: t('invite.role'), value: t(`roles.${inv.role}`, { defaultValue: inv.role }) },
    { icon: Clock, label: t('invite.expiresAt'), value: formatDate(inv.expiresAt) },
  ]
  const steps = [
    { label: t('invite.stepAccount'), done: Boolean(user) && emailMatches },
    { label: t('invite.stepJoin'), done: false },
  ]
  const currentStep = steps.findIndex((step) => !step.done)

  return (
    <div className="grid gap-4">
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 16, rotate: -2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xl"
      >
        <div className="flex items-center gap-3 bg-gradient-to-br from-[#ff7a2e] via-[#ff4b0b] to-[#b83200] p-4 text-white">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20 text-xl font-extrabold uppercase ring-1 ring-white/40">
            {inv.workspaceName.charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider uppercase opacity-80">{t('invite.workspaceLabel')}</p>
            <p className="truncate text-xl font-extrabold tracking-tight">{inv.workspaceName}</p>
          </div>
        </div>
        <dl className="grid divide-y divide-line px-4">
          {details.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-2 py-2 text-xs">
              <Icon className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
              <dt className="text-text-muted">{label}</dt>
              <dd className="ml-auto min-w-0 truncate font-bold" title={value}>{value}</dd>
            </div>
          ))}
        </dl>
      </motion.section>

      <ol className="flex items-center justify-center gap-2 text-xs font-bold">
        {steps.map((step, index) => (
          <li key={step.label} aria-current={index === currentStep ? 'step' : undefined} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden="true" className="h-px w-10 bg-line" />}
            <span className={`grid size-6 place-items-center rounded-full ${step.done || index === currentStep ? 'bg-[#d63a00] text-white' : 'bg-surface-muted text-text-muted'}`}>
              {step.done ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
            </span>
            <span className={index === currentStep ? '' : 'text-text-muted'}>{step.label}</span>
          </li>
        ))}
      </ol>

      {acceptMutation.error && <Banner tone="error">{translateApiError(acceptMutation.error, t)}</Banner>}

      {!user ? (
        <div className="grid gap-2 text-center">
          <Link to={`/register?returnTo=${returnTo}`} state={{ email: inv.email }} className={PRIMARY}>
            {t('invite.createAccount')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <p className="mt-1 text-xs text-text-muted">{t('invite.haveAccount')}</p>
          <Link to={`/login?returnTo=${returnTo}`} className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-bold hover:border-accent">
            {t('invite.signInToAccept')}
          </Link>
        </div>
      ) : !emailMatches ? (
        <div className="grid gap-2">
          <Banner tone="warning">
            <Trans i18nKey="invite.wrongEmail" ns="workspaces" values={{ currentEmail: user.email, invitedEmail: inv.email }} components={{ strong: <strong /> }} />
          </Banner>
          <Button variant="secondary" disabled={signOutMutation.isPending} onClick={() => signOutMutation.mutate()}>
            <LogOut className="size-4" aria-hidden="true" />
            {t('invite.signOut')}
          </Button>
        </div>
      ) : (
        <Button className="py-3 shadow-lg" disabled={acceptMutation.isPending} onClick={() => acceptMutation.mutate()}>
          {acceptMutation.isPending ? t('invite.joining') : t('invite.joinWorkspace', { workspace: inv.workspaceName })}
          {!acceptMutation.isPending && <ArrowRight className="size-4" aria-hidden="true" />}
        </Button>
      )}
    </div>
  )
}
