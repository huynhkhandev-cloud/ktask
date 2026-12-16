import type { InvoiceDto } from '@ktask/contracts'
import { CheckCircle2, Copy, QrCode, XCircle } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { formatDateTime, formatVnd } from '../../../shared/lib/i18n/formatters'
import { Button } from '../../../shared/ui/button'
import { Badge, Banner } from '../../../shared/ui/display'

type CheckoutInvoice = InvoiceDto & {
  paymentInstructions?: { qrImageUrl: string; bankName: string; accountNumber: string; accountHolder: string; transferContent: string } | null
}

/** The VietQR transfer screen for one invoice (F17). */
export function BillingCheckout({
  invoice,
  canVoid,
  onCopy,
  onVoid,
}: {
  invoice: CheckoutInvoice
  canVoid: boolean
  onCopy: (value: string, label: string) => void
  onVoid: () => void
}) {
  const { t, i18n } = useTranslation('billing')
  const locale = i18n.language
  const pay = invoice.paymentInstructions

  const transferNote = pay?.transferContent ?? invoice.paymentCode

  const rows: { label: string; value: string; copyValue?: string; copyLabel?: string; strong?: boolean }[] = [
    ...(pay
      ? [
          { label: t('workspace.checkout.bank'), value: pay.bankName },
          { label: t('workspace.checkout.accountNumber'), value: pay.accountNumber, copyValue: pay.accountNumber, copyLabel: t('workspace.checkout.accountNumber') },
          { label: t('workspace.checkout.accountHolder'), value: pay.accountHolder },
        ]
      : []),
    { label: t('workspace.checkout.amountDue'), value: formatVnd(invoice.remainingAmount, locale), copyValue: String(invoice.remainingAmount), copyLabel: t('workspace.checkout.amountLabel') },
    { label: t('workspace.checkout.transferNote'), value: transferNote, copyValue: transferNote, copyLabel: t('workspace.checkout.paymentCodeLabel'), strong: true },
    { label: t('workspace.checkout.expiresAt'), value: formatDateTime(invoice.expiresAt, locale) },
  ]

  return (
    <section className="grid gap-3 rounded-2xl border-2 border-accent/50 bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <QrCode className="size-4 text-accent" aria-hidden="true" />
          {t('checkoutTitle', { number: invoice.number })}
        </h3>
        <Badge tone={invoice.status === 'Paid' ? 'success' : invoice.status === 'Open' ? 'warning' : 'danger'}>
          {t(`enums.invoiceStatuses.${invoice.status}`, { defaultValue: invoice.status })}
        </Badge>
      </div>

      {invoice.status === 'Paid' && (
        <Banner tone="success">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="size-4" />
            {t('workspace.checkout.paidBanner', { planName: invoice.planSnapshot.name, seats: invoice.seats })}
          </span>
        </Banner>
      )}
      {invoice.status === 'Expired' && (
        <Banner tone="error">
          <span className="inline-flex items-center gap-1.5">
            <XCircle className="size-4" />
            {t('workspace.checkout.expiredBanner')}
          </span>
        </Banner>
      )}

      {invoice.status === 'Open' && (
        <div className="grid gap-4 md:grid-cols-[11rem_1fr]">
          {pay ? (
            <div className="flex flex-col items-center justify-center self-start rounded-xl border border-line bg-white p-2">
              <img src={pay.qrImageUrl} alt={t('workspace.checkout.qrAlt', { paymentCode: invoice.paymentCode })} className="size-36 object-contain" />
              <span className="mt-1 text-center text-[11px] font-medium text-neutral-700">{t('workspace.checkout.scanPrompt')}</span>
            </div>
          ) : (
            <div className="flex items-center justify-center rounded-xl border border-line bg-surface-muted p-3 text-center text-xs text-text-muted">
              {t('workspace.checkout.sepayDisabled')}
            </div>
          )}

          <div className="grid content-start gap-2 text-xs">
            <Banner tone="warning">
              <strong>{t('doNotEditNote')}</strong>
            </Banner>
            {invoice.amountPaid > 0 && (
              <Banner tone="info">
                <Trans
                  ns="billing"
                  i18nKey="workspace.checkout.partiallyPaid"
                  values={{ paid: formatVnd(invoice.amountPaid, locale), remaining: formatVnd(invoice.remainingAmount, locale) }}
                  components={{ strong: <strong /> }}
                />
              </Banner>
            )}
            <dl className="grid divide-y divide-line">
              {rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-text-muted">{row.label}</dt>
                  <dd className={`flex items-center gap-1.5 text-right font-bold ${row.strong ? 'font-mono text-accent' : ''}`}>
                    {row.value}
                    {row.copyValue !== undefined && row.copyLabel && (
                      <button
                        type="button"
                        aria-label={t('workspace.checkout.copyAria', { label: row.copyLabel })}
                        onClick={() => onCopy(row.copyValue!, row.copyLabel!)}
                        className="grid size-6 place-items-center rounded-full text-text-muted hover:bg-surface-muted hover:text-text"
                      >
                        <Copy className="size-3" aria-hidden="true" />
                      </button>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {canVoid && (
              <Button type="button" size="sm" variant="secondary" className="justify-self-end" onClick={onVoid}>
                {t('workspace.checkout.voidInvoice')}
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
