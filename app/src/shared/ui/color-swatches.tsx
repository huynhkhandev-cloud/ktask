import { Check, Pipette } from 'lucide-react'

const PRESETS = ['#FF4B0B', '#E11D48', '#7C3AED', '#2563EB', '#0891B2', '#16A34A', '#CA8A04', '#64748B']

export function ColorSwatches({
  value,
  onChange,
  label,
  customLabel,
}: {
  value: string
  onChange: (color: string) => void
  label: string
  customLabel: string
}) {
  const isPreset = PRESETS.some((preset) => preset.toLowerCase() === value.toLowerCase())
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {PRESETS.map((preset) => {
        const active = preset.toLowerCase() === value.toLowerCase()
        return (
          <button
            key={preset}
            type="button"
            aria-label={preset}
            aria-pressed={active}
            onClick={() => onChange(preset)}
            className="grid size-7 place-items-center rounded-full text-white transition-transform hover:scale-110"
            style={{ backgroundColor: preset }}
          >
            {active && <Check className="size-3.5" aria-hidden="true" />}
          </button>
        )
      })}
      <label
        className={`relative grid size-7 cursor-pointer place-items-center rounded-full border border-dashed border-line ${isPreset ? 'text-text-muted' : 'text-white'}`}
        style={isPreset ? undefined : { backgroundColor: value }}
        title={customLabel}
      >
        <Pipette className="size-3.5" aria-hidden="true" />
        <input type="color" aria-label={customLabel} value={value} onChange={(event) => onChange(event.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  )
}
