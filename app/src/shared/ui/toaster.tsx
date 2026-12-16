import { useTranslation } from 'react-i18next'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useToastStore } from '../lib/toast-store'

const TONE_CLASS = {
  info: 'border-line bg-surface text-text',
  success: 'border-emerald-500/40 bg-surface text-text',
  error: 'border-red-500/50 bg-surface text-text',
} as const

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismissToast)
  const { t } = useTranslation('common')

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-label={t('states.notifications')}
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-2.5 border p-3.5 shadow-lg ${TONE_CLASS[item.tone]}`}
        >
          {item.tone === 'success' && (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
          )}
          {item.tone === 'error' && (
            <XCircle className="mt-0.5 size-4 shrink-0 text-red-500" />
          )}
          {item.tone === 'info' && (
            <Info className="mt-0.5 size-4 shrink-0 text-accent" />
          )}
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold">{item.title}</p>
            {item.message && (
              <p className="mt-0.5 text-text-muted">{item.message}</p>
            )}
          </div>
          <button
            type="button"
            aria-label={t('actions.dismissNotification')}
            onClick={() => dismiss(item.id)}
            className="text-text-muted hover:text-text"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
