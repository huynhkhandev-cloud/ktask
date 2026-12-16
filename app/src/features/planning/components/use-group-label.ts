import { useTranslation } from 'react-i18next'
import { type ItemGroup, NO_GROUP_KEY } from '../lib/grouping'

export function useGroupLabel() {
  const { t } = useTranslation('planning')
  return (group: ItemGroup): string => {
    if (group.label) return group.label
    if (group.key !== NO_GROUP_KEY) return '—'
    return group.mode === 'epic' ? t('group.noEpic') : t('board.unassigned')
  }
}
