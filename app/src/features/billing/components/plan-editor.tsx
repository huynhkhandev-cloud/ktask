import {
  PLAN_FAMILIES,
  PLAN_FEATURES,
  type PlanDto,
  type PlanEntitlements,
  type PlanFamily,
  planEntitlementsSchema,
  PRICING_MODELS,
  type PricingModel,
} from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Infinity as InfinityIcon, Save } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { Switch } from '../../../shared/ui/switch'
import { billingApi, billingKeys } from '../api/billing-api'
import { limitKeysOf } from './plan-meta'

const NEW_PLAN = {
  code: '',
  name: '',
  family: 'Team' as PlanFamily,
  pricingModel: 'PerSeat' as PricingModel,
  seatPriceMonthly: 200_000,
  seatPriceYearly: 2_000_000,
  minSeats: 2,
  entitlements: {
    limits: { Stakeholders: 15, Projects: 30, AuditLogDays: 90 },
    perSeat: { StorageMb: 4096, AiRequests: 300 },
    features: ['Webhooks', 'Integrations', 'Mcp'],
  } as PlanEntitlements,
}

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([name]) => name !== key))

/** Create or edit a plan. `plan` is null for a new one; mount it fresh per plan. */
export function PlanEditor({ plan, onSaved }: { plan: PlanDto | null; onSaved: (code: string) => void }) {
  const { t } = useTranslation('billing')
  const queryClient = useQueryClient()
  const initial = plan ?? NEW_PLAN
  const [code, setCode] = useState(initial.code)
  const [name, setName] = useState(initial.name)
  const [family, setFamily] = useState<PlanFamily>(initial.family)
  const [pricingModel, setPricingModel] = useState<PricingModel>(initial.pricingModel)
  const [monthly, setMonthly] = useState(initial.seatPriceMonthly)
  const [yearly, setYearly] = useState(initial.seatPriceYearly)
  const [minSeats, setMinSeats] = useState(initial.minSeats)
  const [ent, setEnt] = useState<PlanEntitlements>(initial.entitlements)
  /** Raw text while the JSON box is being typed in; null means it mirrors `ent`. */
  const [json, setJson] = useState<string | null>(null)
  const [jsonError, setJsonError] = useState(false)
  const locked = Boolean(plan?.hasSubscribers)

  const change = (next: PlanEntitlements) => {
    setEnt(next)
    setJson(null)
    setJsonError(false)
  }

  const typeJson = (text: string) => {
    setJson(text)
    try {
      const parsed = planEntitlementsSchema.safeParse(JSON.parse(text))
      if (parsed.success) setEnt(parsed.data)
      setJsonError(!parsed.success)
    } catch {
      setJsonError(true)
    }
  }

  const save = useMutation({
    mutationFn: () => {
      const common = { name: name.trim(), family, entitlements: ent }
      const pricing = { pricingModel, seatPriceMonthly: monthly, seatPriceYearly: yearly, minSeats }
      if (!plan) {
        return billingApi.platformCreatePlan({ ...common, ...pricing, code: code.trim().toLowerCase(), isPublic: true, sortOrder: 50 })
      }
      return billingApi.platformUpdatePlan(plan.code, { ...common, ...(locked ? {} : pricing), version: plan.version })
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.platformPlans() })
      onSaved(saved.code)
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!jsonError) save.mutate()
  }

  const amount = (value: string) => (value === '' ? undefined : Number(value))

  return (
    <form onSubmit={submit} className="grid gap-5">
      {save.error && (
        <Banner tone="error">{save.error instanceof ApiError ? translateApiError(save.error, t) : t('platform.plans.errors.saveFailed')}</Banner>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <FormField id="plan-code" label={t('platform.plans.form.codeLabel')}>
          <Input id="plan-code" value={code} onChange={(e) => setCode(e.target.value)} disabled={Boolean(plan)} placeholder={t('platform.plans.form.codePlaceholder')} required />
        </FormField>
        <FormField id="plan-name" label={t('platform.plans.form.nameLabel')}>
          <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </FormField>
        <FormField id="plan-family" label={t('platform.plans.form.familyLabel')}>
          <Select id="plan-family" value={family} onChange={(e) => setFamily(e.target.value as PlanFamily)}>
            {PLAN_FAMILIES.map((value) => (
              <option key={value} value={value}>
                {t(`enums.planFamilies.${value}`, { defaultValue: value })}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="plan-model" label={t('platform.plans.form.pricingModelLabel')}>
          <Select id="plan-model" value={pricingModel} disabled={locked} onChange={(e) => setPricingModel(e.target.value as PricingModel)}>
            {PRICING_MODELS.map((value) => (
              <option key={value} value={value}>
                {t(`enums.pricingModels.${value}`, { defaultValue: value })}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="plan-min-seats" label={t('platform.plans.form.minSeatsLabel')}>
          <Input id="plan-min-seats" type="number" min={1} disabled={locked} value={minSeats} onChange={(e) => setMinSeats(Number(e.target.value) || 1)} />
        </FormField>
        <FormField id="plan-monthly" label={t('platform.plans.form.monthlyLabel')}>
          <Input id="plan-monthly" type="number" min={0} disabled={locked} value={monthly} onChange={(e) => setMonthly(Number(e.target.value) || 0)} />
        </FormField>
        <FormField id="plan-yearly" label={t('platform.plans.form.yearlyLabel')}>
          <Input id="plan-yearly" type="number" min={0} disabled={locked} value={yearly} onChange={(e) => setYearly(Number(e.target.value) || 0)} />
        </FormField>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-extrabold">{t('platform.plans.limitsHeading')}</legend>
        <div className="grid grid-cols-[1fr_6.5rem_6.5rem_2.25rem] items-center gap-2 text-xs font-bold text-text-muted">
          <span />
          <span>{t('platform.plans.limitBase')}</span>
          <span>{t('platform.plans.limitPerUser')}</span>
        </div>
        {limitKeysOf([{ entitlements: ent }]).map((key) => {
          const label = t(`enums.limits.${key}`, { defaultValue: key })
          const unlimited = ent.limits[key] === null
          return (
            <div key={key} className="grid grid-cols-[1fr_6.5rem_6.5rem_2.25rem] items-center gap-2">
              <span className="text-sm font-bold">{label}</span>
              <Input
                type="number"
                min={0}
                aria-label={`${label} - ${t('platform.plans.limitBase')}`}
                placeholder={unlimited ? '∞' : '—'}
                disabled={unlimited}
                value={ent.limits[key] ?? ''}
                onChange={(e) => {
                  const value = amount(e.target.value)
                  change({ ...ent, limits: value === undefined ? without(ent.limits, key) : { ...ent.limits, [key]: value } })
                }}
              />
              <Input
                type="number"
                min={0}
                aria-label={`${label} - ${t('platform.plans.limitPerUser')}`}
                placeholder="—"
                disabled={unlimited}
                value={ent.perSeat[key] ?? ''}
                onChange={(e) => {
                  const value = amount(e.target.value)
                  change({ ...ent, perSeat: value === undefined ? without(ent.perSeat, key) : { ...ent.perSeat, [key]: value } })
                }}
              />
              <button
                type="button"
                aria-pressed={unlimited}
                aria-label={t('platform.plans.unlimitedFor', { name: label })}
                title={t('platform.plans.unlimited')}
                onClick={() =>
                  change({
                    ...ent,
                    limits: unlimited ? without(ent.limits, key) : { ...ent.limits, [key]: null },
                    perSeat: without(ent.perSeat, key),
                  })
                }
                className={`grid size-9 place-items-center rounded-full ${unlimited ? 'bg-[#d63a00] text-white' : 'bg-surface-muted text-text-muted hover:text-text'}`}
              >
                <InfinityIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-extrabold">{t('platform.plans.featuresHeading')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PLAN_FEATURES.map((feature) => (
            <Switch
              key={feature}
              label={t(`enums.features.${feature}`, { defaultValue: feature })}
              checked={ent.features.includes(feature)}
              onChange={(on) => change({ ...ent, features: on ? [...ent.features, feature] : ent.features.filter((x) => x !== feature) })}
            />
          ))}
        </div>
      </fieldset>

      <details className="rounded-2xl bg-surface-muted px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold">{t('platform.plans.advanced')}</summary>
        <div className="grid gap-2 pt-3">
          <Textarea rows={8} aria-label={t('platform.plans.advanced')} value={json ?? JSON.stringify(ent, null, 2)} onChange={(e) => typeJson(e.target.value)} />
          {jsonError && <p className="text-xs font-bold text-red-600">{t('platform.plans.invalidJson')}</p>}
        </div>
      </details>

      <Button type="submit" className="justify-self-end" disabled={save.isPending || jsonError}>
        <Save className="size-4" aria-hidden="true" />
        {t('platform.plans.form.saveButton')}
      </Button>
    </form>
  )
}
