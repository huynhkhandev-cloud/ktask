import { CalendarDays } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fromDateValue, toDateValue } from '../lib/date-value'
import { CalendarMonth } from './calendar-month'

const PANEL = { width: 300, height: 372, gap: 8 }

/**
 * A date field with Ktask's own calendar. It lives in the top layer, so dialogs
 * and scrolling boxes never clip it.
 */
export function DateInput({
  id,
  value,
  onChange,
  required,
  disabled,
}: {
  id?: string
  value: string
  onChange: (event: { target: { value: string } }) => void
  required?: boolean
  disabled?: boolean
}) {
  const { t, i18n } = useTranslation('common')
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const textId = useId()
  const [isOpen, setOpen] = useState(false)
  const [place, setPlace] = useState({ top: 0, left: 0 })
  const date = fromDateValue(value)
  const text = date
    ? new Intl.DateTimeFormat(i18n.language, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
    : t('date.placeholder')

  const open = () => {
    const box = trigger.current!.getBoundingClientRect()
    const below = box.bottom + PANEL.gap
    const fits = below + PANEL.height <= window.innerHeight
    setPlace({
      top: fits ? below : Math.max(PANEL.gap, box.top - PANEL.gap - PANEL.height),
      left: Math.max(PANEL.gap, Math.min(box.left, window.innerWidth - PANEL.width - PANEL.gap)),
    })
    panel.current?.showPopover?.()
  }

  const pick = (next: string) => {
    onChange({ target: { value: next } })
    panel.current?.hidePopover?.()
    trigger.current?.focus()
  }

  return (
    <div className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-describedby={textId}
        onClick={open}
        className={`flex h-11 w-full items-center justify-between gap-3 rounded-xl border bg-surface pr-1.5 pl-3.5 text-left text-sm transition-colors hover:border-accent disabled:opacity-50 ${isOpen ? 'border-accent' : 'border-line'}`}
      >
        <span id={textId} className={`truncate ${date ? 'font-bold' : 'text-text-muted'}`}>
          {text}
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <CalendarDays className="size-4" aria-hidden="true" />
        </span>
      </button>
      {/* Lets the form's own "required" check still apply. */}
      {required && (
        <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} className="pointer-events-none absolute bottom-0 left-1/2 size-px opacity-0" />
      )}
      <div
        ref={panel}
        popover="auto"
        role="dialog"
        aria-label={t('date.calendar')}
        onToggle={(event) => setOpen(event.newState === 'open')}
        style={{ ...place, width: PANEL.width }}
        className="fixed inset-auto m-0 rounded-[22px] border border-line bg-white p-3 text-text shadow-[0_24px_48px_-20px_rgb(0_0_0/0.4)] dark:bg-[#1b2230]"
      >
        {isOpen && (
          <>
            <CalendarMonth value={value} onPick={pick} />
            <div className="mt-2 flex justify-between border-t border-line pt-2 text-xs font-bold">
              <button type="button" onClick={() => pick('')} className="rounded-full px-3 py-1.5 text-text-muted hover:bg-surface-muted">
                {t('date.clear')}
              </button>
              <button type="button" onClick={() => pick(toDateValue(new Date()))} className="rounded-full px-3 py-1.5 text-accent hover:bg-accent-soft">
                {t('date.today')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
