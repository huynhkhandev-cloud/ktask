import type { QueryDefinition, SavedQueryDto } from '@ktask/contracts'
import { Bookmark, Pin, Sparkles, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'

const ROW = 'flex w-full min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium hover:bg-surface'
const ICON = 'grid size-6 shrink-0 place-items-center rounded-full text-text-muted hover:bg-surface-muted'

export function QueryLibrary({
  presets,
  saved,
  onApply,
  onPin,
  onDelete,
}: {
  presets: ReadonlyArray<{ id: string; name: string; definition: QueryDefinition }>
  saved: readonly SavedQueryDto[]
  onApply: (definition: QueryDefinition) => void
  onPin: (id: string) => void
  onDelete: (id: string) => void
}) {
  const { t } = useTranslation('queries')

  return (
    <aside className="grid content-start gap-4 rounded-2xl bg-surface-muted p-3">
      <div className="grid gap-0.5">
        <h2 className="flex items-center gap-2 px-2.5 pb-1 text-sm font-extrabold">
          <Sparkles className="size-4 text-accent" aria-hidden="true" />
          {t('builder.presetsLabel')}
        </h2>
        {presets.map((preset) => (
          <button key={preset.id} type="button" onClick={() => onApply(preset.definition)} className={ROW}>
            <span className="truncate">{preset.name}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-0.5">
        <h2 className="flex items-center gap-2 px-2.5 pb-1 text-sm font-extrabold">
          <Bookmark className="size-4 text-accent" aria-hidden="true" />
          {t('builder.savedLabel')}
        </h2>
        {saved.length === 0 && <p className="px-2.5 text-xs text-text-muted">{t('builder.savedEmpty')}</p>}
        {saved.map((query) => (
          <div key={query.id} className="flex items-center gap-1">
            <button type="button" onClick={() => onApply(query.definition)} className={ROW}>
              <span className="truncate">{query.name}</span>
              <Badge>{t(`scopes.${query.scope}`, { defaultValue: query.scope })}</Badge>
            </button>
            <button type="button" title={t('builder.pinToDashboard')} aria-label={t('builder.pinToDashboard')} onClick={() => onPin(query.id)} className={`${ICON} hover:text-accent`}>
              <Pin className="size-3.5" />
            </button>
            <button type="button" title={t('builder.deleteSavedQuery')} aria-label={t('builder.deleteSavedQuery')} onClick={() => onDelete(query.id)} className={`${ICON} hover:text-red-600`}>
              <Trash2 className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </aside>
  )
}
