import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../../shared/lib/api-client'
import { translateApiError } from '../../../../shared/lib/i18n/error-translation'

export interface Notice {
  tone: 'success' | 'error'
  text: string
}

export function useSettingsNotice() {
  const { t } = useTranslation('projects')
  const [notice, setNotice] = useState<Notice | null>(null)
  const succeed = useCallback((text: string) => setNotice({ tone: 'success', text }), [])
  const fail = useCallback(
    (fallback: string) => (error: unknown) =>
      setNotice({ tone: 'error', text: error instanceof ApiError ? translateApiError(error, t) : fallback }),
    [t],
  )
  return { notice, succeed, fail }
}
