import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../../shared/lib/api-client'
import { translateApiError } from '../../../../shared/lib/i18n/error-translation'
import { pushToast } from '../../../../shared/lib/toast-store'
import { useProjectContext } from '../../../projects'
import { workItemKeys } from '../../api/work-items-api'

export const DETAIL_ROWS = 'divide-y divide-line overflow-hidden rounded-xl border border-line'
export const DETAIL_ROW = 'flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm'
export const DETAIL_EMPTY = 'rounded-xl border border-dashed border-line px-3.5 py-4 text-center text-xs text-text-muted'

/** Refresh and error reporting shared by every card on the detail page. */
export function useDetailFeedback() {
  const { i18n } = useTranslation()
  const { workspaceId } = useProjectContext()
  const queryClient = useQueryClient()

  return {
    invalidate: () => {
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
    },
    done: (title: string) => pushToast({ tone: 'success', title }),
    fail: (fallback: string) => (err: unknown) =>
      pushToast({
        tone: 'error',
        title: err instanceof ApiError ? translateApiError(err, i18n.t) : fallback,
      }),
  }
}
