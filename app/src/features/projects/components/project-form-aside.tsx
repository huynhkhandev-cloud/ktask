import { Check, Palette } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** What the project card will look like, and the colour that paints it. */
export function ProjectFormAside({
  name,
  projectKey,
  type,
  color,
  colors,
  onColor,
}: {
  name: string
  projectKey: string
  type: string
  color: string
  colors: readonly string[]
  onColor: (value: string) => void
}) {
  const { t } = useTranslation('projects')
  const isCustom = !colors.includes(color)

  return (
    <div className="grid content-start gap-4">
      <div aria-hidden="true">
        <p className="mb-2 text-[13px] font-bold">{t('createDialog.preview')}</p>
        <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-[0_24px_44px_-28px_rgb(0_0_0/0.5)]">
          <div
            className="relative h-28 transition-colors duration-300"
            style={{ background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #111827))` }}
          >
            <span className="absolute -top-8 -right-6 size-28 rounded-full border-[18px] border-white/15" />
            <span className="absolute -bottom-6 left-5 grid size-14 place-items-center rounded-2xl bg-white text-sm font-extrabold shadow-lg" style={{ color }}>
              {projectKey.slice(0, 4) || '?'}
            </span>
          </div>
          <div className="grid gap-1 px-5 pt-9 pb-5">
            <p className="text-xs font-bold text-text-muted">{projectKey || t('createDialog.fields.keyPlaceholder')}</p>
            <p className="truncate text-lg font-extrabold tracking-tight">{name || t('createDialog.untitled')}</p>
            <span className="mt-1 justify-self-start rounded-full bg-surface-muted px-2.5 py-1 text-xs font-bold text-text-muted">{type}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        <span className="text-[13px] font-bold">{t('createDialog.fields.accentColor')}</span>
        <div className="flex flex-wrap items-center gap-2.5">
          {colors.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={t('createDialog.fields.colorAria', { color: swatch })}
              aria-pressed={color === swatch}
              onClick={() => onColor(swatch)}
              className="grid size-8 place-items-center rounded-full text-white transition-transform hover:scale-110"
              style={{ backgroundColor: swatch }}
            >
              {color === swatch && <Check className="size-4" aria-hidden="true" />}
            </button>
          ))}
          <label
            className="relative grid size-8 cursor-pointer place-items-center rounded-full text-white focus-within:ring-2 focus-within:ring-accent"
            style={{ background: isCustom ? color : 'conic-gradient(#ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)' }}
          >
            {isCustom ? <Check className="size-4" aria-hidden="true" /> : <Palette className="size-4" aria-hidden="true" />}
            <input
              type="color"
              aria-label={t('createDialog.fields.customHexAria')}
              value={color}
              onChange={(e) => onColor(e.target.value.toUpperCase())}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>
    </div>
  )
}
