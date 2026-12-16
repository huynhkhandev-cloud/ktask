import { Eye, EyeOff, type LucideIcon, LoaderCircle, ArrowRight } from 'lucide-react'
import { type ComponentProps, type FormEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

const METER_STEPS = 4
const METER_COLORS = ['#dc2626', '#ea580c', '#d97706', '#059669']

/** Rows share one rounded container, like a macOS settings group. */
export function FieldGroup({ children }: { children: ReactNode }) {
  return <div className="field-group">{children}</div>
}

/** One point each for the minimum length, extra length, mixed case and symbols. */
function strength(value: string) {
  return [
    value.length >= 10,
    value.length >= 14,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value) && /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length
}

type FieldProps = ComponentProps<'input'> & {
  id: string
  label: string
  icon: LucideIcon
  hint?: string
  error?: string
  meter?: boolean
}

export function Field({ id, label, icon: Icon, hint, error, meter, type = 'text', placeholder, ...input }: FieldProps) {
  const { t } = useTranslation('auth')
  const [revealed, setRevealed] = useState(false)
  const [score, setScore] = useState(0)
  const secret = type === 'password'
  const note = error ?? hint

  return (
    <div className={`field-row ${error ? 'has-error' : ''}`}>
      <Icon className="field-icon" aria-hidden="true" />
      <div className="field-box">
        <input
          {...input}
          id={id}
          type={secret && revealed ? 'text' : type}
          // A blank placeholder lets CSS tell an empty field from a filled one.
          placeholder={placeholder ?? ' '}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onInput={meter ? (event: FormEvent<HTMLInputElement>) => setScore(strength(event.currentTarget.value)) : undefined}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {secret ? (
        <button
          type="button"
          className="field-reveal"
          onClick={() => setRevealed((value) => !value)}
          aria-pressed={revealed}
          aria-label={t(revealed ? 'reveal.hide' : 'reveal.show')}
        >
          {revealed ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      ) : null}
      {meter ? (
        <div className="field-meter" aria-hidden="true">
          {Array.from({ length: METER_STEPS }, (_, step) => (
            <span key={step} style={step < score ? { background: METER_COLORS[score - 1] } : undefined} />
          ))}
        </div>
      ) : null}
      {note ? (
        <p id={`${id}-note`} className="field-note">
          {note}
        </p>
      ) : null}
    </div>
  )
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy} className="submit-pill">
      <span>{children}</span>
      {busy ? (
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <ArrowRight className="submit-arrow size-5" aria-hidden="true" />
      )}
    </button>
  )
}
