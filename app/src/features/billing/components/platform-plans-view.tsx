import { PLAN_FAMILIES, type PlanDto, type PlanFamily } from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Layers, Plus } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { TrafficLights } from '../../../shared/ui/glass/traffic-lights'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'
import { billingApi, billingKeys } from '../api/billing-api'
import { PlanEditor } from './plan-editor'
import { PlanCard } from './plan-card'
import { FAMILY_STYLE } from './plan-meta'
import { PlanTable } from './plan-table'

export function PlatformPlansView() {
  const { t } = useTranslation('billing')
  const queryClient = useQueryClient()
  const reduce = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const view = searchParams.get('view') === 'compare' ? 'compare' : 'cards'
  const [family, setFamily] = useState<PlanFamily | ''>('')
  const [yearly, setYearly] = useState(false)
  const [editing, setEditing] = useState<PlanDto | 'new' | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [askDelete, confirmDialog] = useConfirmDelete()

  const plansQuery = useQuery({
    queryKey: billingKeys.platformPlans(),
    queryFn: () => billingApi.platformListPlans(),
  })

  const deleteMutation = useMutation({
    mutationFn: (planCode: string) => billingApi.platformDeletePlan(planCode),
    onSuccess: () => {
      setNotice({ tone: 'success', text: t('platform.plans.notices.deletedOrArchived') })
      void queryClient.invalidateQueries({ queryKey: billingKeys.platformPlans() })
    },
    onError: (err) =>
      setNotice({ tone: 'error', text: err instanceof ApiError ? translateApiError(err, t) : t('platform.plans.errors.deleteFailed') }),
  })

  const all = plansQuery.data ?? []
  const shown = all.filter((plan) => !family || plan.family === family)
  const filters = [
    { id: '' as const, label: t('platform.plans.all'), icon: Layers, count: all.length },
    ...PLAN_FAMILIES.map((value) => ({
      id: value,
      label: t(`enums.planFamilies.${value}`, { defaultValue: value }),
      icon: FAMILY_STYLE[value].icon,
      count: all.filter((plan) => plan.family === value).length,
    })),
  ]
  const confirmRemove = (plan: PlanDto) => askDelete(plan.name, () => deleteMutation.mutate(plan.code))
  const open = (target: PlanDto | 'new') => {
    setNotice(null)
    setEditing(target)
  }

  return (
    <div className="lg lg-strong grid min-h-[calc(100dvh-11rem)] min-w-0 overflow-hidden rounded-[28px] lg:grid-cols-[16rem_1fr]">
      <div className="flex min-w-0 flex-col gap-4 border-line bg-surface-muted p-4 max-lg:border-b lg:border-r">
        <TrafficLights />
        <h1 className="px-2 text-2xl font-extrabold tracking-tight">{t('platform.plans.pageTitle')}</h1>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {filters.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id || 'all'}
              type="button"
              aria-pressed={family === id}
              onClick={() => setFamily(id)}
              className={`relative isolate flex shrink-0 items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm font-bold ${family === id ? '' : 'hover:bg-surface'}`}
            >
              {family === id && (
                <motion.span layoutId="platform-plans-family" transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 -z-10 rounded-2xl bg-accent-soft" />
              )}
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ff7a2e] to-[#d63a00] text-white">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap">{label}</span>
              <span className="ml-auto pr-1 text-xs text-text-muted tabular-nums">{count}</span>
            </button>
          ))}
        </div>
        <p className="mt-auto px-2 text-xs text-text-muted max-lg:hidden">{t('platform.plans.pageDescription')}</p>
        <Button type="button" size="sm" className="max-lg:self-start" onClick={() => open('new')}>
          <Plus className="size-3.5" aria-hidden="true" />
          {t('platform.plans.newButton')}
        </Button>
      </div>

      <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
        {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t('platform.plans.viewAria')} className="flex gap-0.5 rounded-full bg-surface p-1">
            {(['cards', 'compare'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setSearchParams(value === 'compare' ? { view: value } : {}, { replace: true })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${view === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
              >
                {t(value === 'cards' ? 'platform.plans.tabCards' : 'platform.plans.compare')}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t('platform.plans.intervalAria')} className="flex gap-0.5 rounded-full bg-surface p-1">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={yearly === value}
                onClick={() => setYearly(value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${yearly === value ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'}`}
              >
                {t(value ? 'platform.plans.yearly' : 'platform.plans.monthly')}
              </button>
            ))}
          </div>
        </div>

        {plansQuery.isPending ? (
          <p className="text-sm text-text-muted">{t('platform.plans.loading')}</p>
        ) : plansQuery.isError ? (
          <Banner tone="error">{t('platform.plans.loadError')}</Banner>
        ) : shown.length === 0 ? (
          <p className="rounded-2xl bg-surface-muted px-4 py-8 text-center text-sm text-text-muted">{t('platform.plans.empty')}</p>
        ) : view === 'compare' ? (
          <PlanTable plans={shown} yearly={yearly} onEdit={open} onDelete={confirmRemove} />
        ) : (
          <motion.ul
            key={family}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3"
          >
            {shown.map((plan) => (
              <PlanCard key={plan.code} plan={plan} yearly={yearly} onEdit={() => open(plan)} onDelete={() => confirmRemove(plan)} />
            ))}
          </motion.ul>
        )}
      </div>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        maxWidth="2xl"
        title={
          editing && editing !== 'new'
            ? t('platform.plans.editHeading', { code: editing.code, version: editing.version })
            : t('platform.plans.createHeading')
        }
      >
        {editing !== null && (
          <PlanEditor
            plan={editing === 'new' ? null : editing}
            onSaved={(code) => {
              setEditing(null)
              setNotice({ tone: 'success', text: t('platform.plans.notices.saved', { code }) })
            }}
          />
        )}
      </Dialog>
      {confirmDialog}
    </div>
  )
}
