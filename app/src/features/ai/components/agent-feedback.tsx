import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Banner } from '../../../shared/ui/display'

export function AgentFeedback({
  running,
  logs,
  errorState,
}: {
  running: boolean
  logs: string[]
  errorState: { message: string; isQuota: boolean } | null
}) {
  const { t } = useTranslation('ai')
  return (
    <>
      {running && (
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t('agent.streaming')}
        </div>
      )}

      {logs.length > 0 && (
        <div className="grid gap-1 text-xs break-words text-text-muted">
          {logs.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      {errorState && (
        <Banner tone="error">
          <div>{errorState.message}</div>
          {errorState.isQuota && (
            <div className="mt-1">
              <Link to="/billing" className="font-semibold underline hover:opacity-80">
                {t('quota.upgradeLink')}
              </Link>
            </div>
          )}
        </Banner>
      )}
    </>
  )
}
