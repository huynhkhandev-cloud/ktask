import type { MetricDefinitionDto } from '@ktask/contracts'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../../shared/ui/display'

export function MetricCatalog({ definitions }: { definitions: readonly MetricDefinitionDto[] }) {
  const { t } = useTranslation('metrics')
  return (
    <section className="grid gap-2 rounded-2xl bg-surface-muted p-3">
      <h3 className="px-1 text-sm font-extrabold">{t('catalog.heading', { count: definitions.length })}</h3>
      <ul className="grid max-h-[32rem] gap-2 overflow-y-auto text-xs">
        {definitions.map((d) => (
          <li key={d.id} className="grid gap-1.5 rounded-xl border border-line bg-surface px-3 py-2.5">
            <div className="grid">
              <span className="text-[13px] font-bold">{d.name}</span>
              <span className="break-all text-text-muted">{d.key}</span>
              {d.description && <p className="text-text-muted">{d.description}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge>{t(`enums.sources.${d.spec.source}`, { defaultValue: d.spec.source })}</Badge>
              <Badge>{t(`enums.units.${d.spec.unit}`, { defaultValue: d.spec.unit })}</Badge>
              {d.isBuiltIn && <Badge tone="accent">{t('catalog.builtInBadge')}</Badge>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
