import { Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Select } from '../../../shared/ui/form-controls'
import { GROUP_MODES, type GroupMode } from '../lib/grouping'

/** "Group by" picker shared by the backlog and the board. */
export function GroupBySelect({
  value,
  onChange,
  exclude = [],
}: {
  value: GroupMode
  onChange: (mode: GroupMode) => void
  exclude?: readonly GroupMode[]
}) {
  const { t } = useTranslation('planning')
  return (
    <label className="flex items-center gap-1.5 text-xs font-bold text-text-muted">
      <Layers className="size-3.5" aria-hidden="true" />
      <span className="max-sm:sr-only">{t('group.label')}</span>
      <Select
        aria-label={t('group.aria')}
        value={value}
        onChange={(e) => onChange(e.target.value as GroupMode)}
        className="h-9 !w-auto !rounded-full !px-3.5 !py-0 text-xs font-bold text-text"
      >
        {GROUP_MODES.filter((mode) => !exclude.includes(mode)).map((mode) => (
          <option key={mode} value={mode}>
            {t(`group.modes.${mode}`)}
          </option>
        ))}
      </Select>
    </label>
  )
}
