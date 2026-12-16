import {
  ACTIVE_AUTOMATION_ACTIONS,
  ACTIVE_AUTOMATION_TRIGGERS,
  AUTOMATION_ACTIONS,
  AUTOMATION_CONDITION_OPS,
  AUTOMATION_TRIGGERS,
  type AutomationAction,
  type AutomationConditionOp,
  type AutomationTrigger,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Power, Trash2, Zap } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'
import { FormField, Input, Select } from '../../../shared/ui/form-controls'
import { SettingsCard } from '../../../shared/ui/settings-card'
import { ICON_BUTTON, SETTINGS_FORM, SETTINGS_LIST, SETTINGS_ROW } from '../../../shared/ui/settings-styles'
import { Switch } from '../../../shared/ui/switch'
import { useProjectContext } from '../../projects'
import { integrationKeys, integrationsApi } from '../api/integrations-api'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'

const ACTIVE_TRIGGER_SET = new Set<string>(ACTIVE_AUTOMATION_TRIGGERS)
const ACTIVE_ACTION_SET = new Set<string>(ACTIVE_AUTOMATION_ACTIONS)
const CONDITION_FIELDS = [
  'priority',
  'type',
  'title',
  'toStatusName',
  'assigneeId',
] as const

export function ProjectAutomationPanel() {
  const { t } = useTranslation('integrations')
  const { formatNumber } = useFormatters()
  const { project, hasPermission } = useProjectContext()
  const canManage = hasPermission('AutomationManage')
  const queryClient = useQueryClient()
  const [askDelete, confirmDialog] = useConfirmDelete()

  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState<AutomationTrigger>('TaskCreated')
  const [action, setAction] = useState<AutomationAction>('EscalateToManager')
  const [condField, setCondField] = useState('priority')
  const [condOp, setCondOp] = useState<AutomationConditionOp>('eq')
  const [condValue, setCondValue] = useState('High')
  const [useCondition, setUseCondition] = useState(true)
  const [webhookUrl, setWebhookUrl] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const listQuery = useQuery({
    queryKey: integrationKeys.rules(project.id),
    queryFn: () => integrationsApi.listRules(project.id),
    enabled: canManage,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      integrationsApi.createRule({
        projectId: project.id,
        name: name.trim(),
        trigger,
        conditions: useCondition
          ? [
              {
                field: condField,
                op: condOp,
                ...(condOp === 'exists' || condOp === 'notexists'
                  ? {}
                  : { value: condValue }),
              },
            ]
          : [],
        action,
        actionConfig: {
          ...(action === 'SendWebhook' && webhookUrl.trim()
            ? { url: webhookUrl.trim() }
            : {}),
          ...(message.trim() ? { message: message.trim() } : {}),
        },
        isEnabled: true,
      }),
    onSuccess: () => {
      setName('')
      setMessage('')
      setWebhookUrl('')
      setNotice({ tone: 'success', text: t('automation.notices.created') })
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.rules(project.id),
      })
    },
    onError: (err) => {
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('automation.errors.saveFailed'),
      })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.toggleRule(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.rules(project.id),
      }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => integrationsApi.deleteRule(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.rules(project.id),
      }),
  })

  if (!canManage) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setNotice(null)
    createMutation.mutate()
  }

  return (
    <SettingsCard icon={Zap} title={t('automation.title')} description={t('automation.description')}>
      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      <form
        onSubmit={handleSubmit}
        className={SETTINGS_FORM}
      >
        <div className="grid gap-3 md:grid-cols-3">
          <FormField id="auto-rule-name" label={t('automation.form.nameLabel')}>
            <Input
              id="auto-rule-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('automation.form.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="auto-trigger" label={t('automation.form.triggerLabel')}>
            <Select
              id="auto-trigger"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value as AutomationTrigger)}
            >
              {AUTOMATION_TRIGGERS.map((triggerItem) => {
                const active = ACTIVE_TRIGGER_SET.has(triggerItem)
                const label = t(`events.${triggerItem}`, {
                  defaultValue: triggerItem,
                })
                return (
                  <option key={triggerItem} value={triggerItem} disabled={!active}>
                    {active
                      ? label
                      : t('automation.optionUnavailable', { label })}
                  </option>
                )
              })}
            </Select>
          </FormField>
          <FormField id="auto-action" label={t('automation.form.actionLabel')}>
            <Select
              id="auto-action"
              value={action}
              onChange={(e) => setAction(e.target.value as AutomationAction)}
            >
              {AUTOMATION_ACTIONS.map((a) => {
                const active = ACTIVE_ACTION_SET.has(a)
                const label = t(`automation.actionLabels.${a}`, {
                  defaultValue: a,
                })
                return (
                  <option key={a} value={a} disabled={!active}>
                    {active
                      ? label
                      : t('automation.optionUnavailable', { label })}
                  </option>
                )
              })}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <Switch label={t('automation.form.addCondition')} checked={useCondition} onChange={setUseCondition} />
          {useCondition && (
            <>
              <Select
                aria-label={t('automation.form.conditionFieldAria')}
                value={condField}
                onChange={(e) => setCondField(e.target.value)}
              >
                {CONDITION_FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {t(`automation.conditionFields.${f}`, { defaultValue: f })}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={t('automation.form.conditionOpAria')}
                value={condOp}
                onChange={(e) =>
                  setCondOp(e.target.value as AutomationConditionOp)
                }
              >
                {AUTOMATION_CONDITION_OPS.map((op) => (
                  <option key={op} value={op}>
                    {t(`automation.conditionOps.${op}`, { defaultValue: op })}
                  </option>
                ))}
              </Select>
              {condOp !== 'exists' && condOp !== 'notexists' && (
                <Input
                  aria-label={t('automation.form.conditionValueAria')}
                  value={condValue}
                  onChange={(e) => setCondValue(e.target.value)}
                  placeholder={t('automation.form.conditionValuePlaceholder')}
                />
              )}
            </>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {action === 'SendWebhook' && (
            <FormField
              id="auto-webhook-url"
              label={t('automation.form.webhookUrlLabel')}
            >
              <Input
                id="auto-webhook-url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder={t('automation.form.webhookUrlPlaceholder')}
                required
              />
            </FormField>
          )}
          <FormField
            id="auto-message"
            label={t('automation.form.customMessageLabel')}
          >
            <Input
              id="auto-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('automation.form.customMessagePlaceholder')}
            />
          </FormField>
        </div>

        <div>
          <Button type="submit" disabled={createMutation.isPending}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('automation.form.createButton')}
          </Button>
        </div>
      </form>

      <ul className={SETTINGS_LIST}>
        {(listQuery.data ?? []).length === 0 ? (
          <li className="px-1 py-2 text-sm text-text-muted">
            {t('automation.empty')}
          </li>
        ) : (
          (listQuery.data ?? []).map((rule) => {
            const triggerLabel = t(`events.${rule.trigger}`, {
              defaultValue: rule.trigger,
            })
            const actionLabel = t(`automation.actionLabels.${rule.action}`, {
              defaultValue: rule.action,
            })
            const conditionText = rule.conditions
              .map((c) => {
                const fieldLabel = t(`automation.conditionFields.${c.field}`, {
                  defaultValue: c.field,
                })
                const opLabel = t(`automation.conditionOps.${c.op}`, {
                  defaultValue: c.op,
                })
                return c.value !== undefined && c.value !== null && c.value !== ''
                  ? `${fieldLabel} ${opLabel} ${String(c.value)}`
                  : `${fieldLabel} ${opLabel}`
              })
              .join(' & ')
            return (
              <li key={rule.id} className={`${SETTINGS_ROW} justify-between`}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-text">
                      {rule.name}
                    </span>
                    <Badge tone={rule.isEnabled ? 'success' : 'neutral'}>
                      {rule.isEnabled
                        ? t('automation.status.active')
                        : t('automation.status.paused')}
                    </Badge>
                    <Badge tone="neutral">
                      {t('automation.runsCount', {
                        count: formatNumber(rule.runCount),
                      })}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-text-muted">
                    {rule.conditions.length > 0 ? (
                      <Trans
                        ns="integrations"
                        i18nKey="automation.summaryWhenIf"
                        values={{
                          trigger: triggerLabel,
                          conditions: conditionText,
                          action: actionLabel,
                        }}
                        components={{ strong: <strong /> }}
                      />
                    ) : (
                      <Trans
                        ns="integrations"
                        i18nKey="automation.summaryWhen"
                        values={{
                          trigger: triggerLabel,
                          action: actionLabel,
                        }}
                        components={{ strong: <strong /> }}
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => toggleMutation.mutate(rule.id)}
                  >
                    <Power className="mr-1 h-3.5 w-3.5" />
                    {rule.isEnabled
                      ? t('automation.actions.disable')
                      : t('automation.actions.enable')}
                  </Button>
                  <button
                    type="button"
                    className={`${ICON_BUTTON} hover:!text-red-600`}
                    aria-label={t('automation.actions.deleteAria', { name: rule.name })}
                    title={t('automation.actions.delete')}
                    onClick={() => askDelete(rule.name, () => deleteMutation.mutate(rule.id))}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            )
          })
        )}
      </ul>
      {confirmDialog}
    </SettingsCard>
  )
}
