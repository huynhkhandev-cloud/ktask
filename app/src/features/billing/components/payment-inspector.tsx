import type { PaymentTransactionDto } from '@ktask/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input } from '../../../shared/ui/form-controls'
import { billingApi, billingKeys } from '../api/billing-api'
import { OPEN_STATUSES } from './payment-status'

/** One transaction's details, with assign and ignore while it is open. */
export function PaymentInspector({ tx, onDone }: { tx: PaymentTransactionDto; onDone: (notice: string) => void }) {
  const { t } = useTranslation('billing')
  const { formatDateTime, formatVnd } = useFormatters()
  const queryClient = useQueryClient()
  const [invoiceId, setInvoiceId] = useState('')
  const [reason, setReason] = useState('')

  const finish = (key: string) => {
    void queryClient.invalidateQueries({ queryKey: billingKeys.platformPayments('') })
    onDone(t(key))
  }
  const assign = useMutation({
    mutationFn: () => billingApi.platformAssignPayment(tx.id, { invoiceId: invoiceId.trim(), reason: reason.trim() }),
    onSuccess: () => finish('platform.payments.notices.assigned'),
  })
  const ignore = useMutation({
    mutationFn: () => billingApi.platformIgnorePayment(tx.id, { reason: reason.trim() }),
    onSuccess: () => finish('platform.payments.notices.ignored'),
  })
  const error = assign.error ?? ignore.error
  const busy = assign.isPending || ignore.isPending

  const facts = [
    [t('platform.payments.amount'), formatVnd(tx.amount)],
    [t('platform.payments.bank'), tx.bankName],
    [t('platform.payments.account'), tx.accountNumber],
    [t('platform.payments.reference'), tx.referenceCode ?? '—'],
    [t('platform.payments.adminNote'), tx.adminNote ?? '—'],
    [t('platform.payments.time'), formatDateTime(tx.transactionAt)],
    [t('platform.payments.source'), t(`enums.paymentSources.${tx.source}`, { defaultValue: tx.source })],
  ]

  return (
    <div className="grid gap-4">
      {error && (
        <Banner tone="error">
          {error instanceof ApiError ? translateApiError(error, t) : t(assign.error ? 'platform.payments.errors.assignFailed' : 'platform.payments.errors.ignoreFailed')}
        </Banner>
      )}
      <p className="rounded-2xl bg-surface-muted p-3 text-sm font-bold break-words">{tx.content}</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl border border-line px-3 py-2">
            <dt className="text-[11px] text-text-muted">{label}</dt>
            <dd className="text-xs font-extrabold break-words">{value}</dd>
          </div>
        ))}
      </dl>

      {OPEN_STATUSES.includes(tx.status) && (
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-extrabold">{t('platform.payments.resolve')}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="pay-invoice-id" label={t('platform.payments.form.invoiceIdLabel')}>
              <Input id="pay-invoice-id" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)} placeholder={t('platform.payments.form.invoiceIdPlaceholder')} />
            </FormField>
            <FormField id="pay-reason" label={t('platform.payments.form.reasonLabel')}>
              <Input id="pay-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('platform.payments.form.reasonPlaceholder')} />
            </FormField>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={busy || !reason.trim()} onClick={() => ignore.mutate()}>
              {t('platform.payments.form.ignoreButton')}
            </Button>
            <Button type="button" disabled={busy || !invoiceId.trim() || !reason.trim()} onClick={() => assign.mutate()}>
              {t('platform.payments.form.assignButton')}
            </Button>
          </div>
        </fieldset>
      )}

      <details className="rounded-2xl bg-surface-muted px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold">{t('platform.payments.raw')}</summary>
        <pre className="mt-3 max-h-48 overflow-auto text-[11px]">{JSON.stringify(tx.rawPayload, null, 2)}</pre>
      </details>
    </div>
  )
}
