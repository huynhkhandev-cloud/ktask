import type { WorkItemDetailDto } from '@ktask/contracts'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { workItemsApi } from '../../api/work-items-api'
import { useDetailFeedback } from './detail-shared'

/** Field and status changes made from the header and the properties panel. */
export function useItemMutations(item: WorkItemDetailDto) {
  const { t } = useTranslation('workItems')
  const { invalidate, done, fail } = useDetailFeedback()

  const update = useMutation({
    mutationFn: (body: Parameters<typeof workItemsApi.update>[1]) =>
      workItemsApi.update(item.id, body),
    onSuccess: () => {
      done(t('detail.notices.updated'))
      invalidate()
    },
    onError: fail(t('detail.errors.update')),
  })

  const move = useMutation({
    mutationFn: (statusId: string) =>
      workItemsApi.move(item.id, { statusId, order: item.order }),
    onSuccess: invalidate,
    onError: fail(t('detail.errors.status')),
  })

  return { update, move }
}
