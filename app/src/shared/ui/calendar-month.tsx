import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fromDateValue, toDateValue } from '../lib/date-value'

const CELLS = 42
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** One month, Monday first, with arrow keys moving between days. */
export function CalendarMonth({ value, onPick }: { value: string; onPick: (value: string) => void }) {
  const { t, i18n } = useTranslation('common')
  const [today] = useState(() => toDateValue(new Date()))
  const [month, setMonth] = useState(() => {
    const start = fromDateValue(value) ?? new Date()
    return new Date(start.getFullYear(), start.getMonth(), 1)
  })

  const offset = (month.getDay() + 6) % 7
  const days = Array.from({ length: CELLS }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i))
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow' })
  const title = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(month)
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[event.key]
    if (!step) return
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const next = buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + step]
    event.preventDefault()
    next?.focus()
  }

  const arrow = 'grid size-8 place-items-center rounded-full hover:bg-surface-muted'

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <button type="button" aria-label={t('date.previous')} onClick={() => move(-1)} className={arrow}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <span aria-live="polite" className="text-sm font-extrabold first-letter:uppercase">
          {title}
        </span>
        <button type="button" aria-label={t('date.next')} onClick={() => move(1)} className={arrow}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 text-center text-[11px] font-bold text-text-muted">
        {days.slice(0, 7).map((day) => (
          <span key={day.getDay()}>{weekday.format(day)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5" onKeyDown={onKeyDown}>
        {days.map((day) => {
          const id = toDateValue(day)
          const selected = id === value
          const outside = day.getMonth() !== month.getMonth()
          return (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={selected}
              onClick={() => onPick(id)}
              className={`grid h-9 place-items-center rounded-full text-sm tabular-nums ${
                selected
                  ? 'bg-[#d63a00] font-extrabold text-white'
                  : `hover:bg-surface-muted ${outside ? 'text-text-muted/50' : 'font-medium'} ${id === today ? 'font-extrabold text-accent ring-1 ring-accent' : ''}`
              }`}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}
