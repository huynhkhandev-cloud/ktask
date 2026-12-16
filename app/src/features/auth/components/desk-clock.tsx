import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const TICK_MS = 15_000

function partOfDay(hour: number) {
  if (hour < 12) return 'morning'
  return hour < 18 ? 'afternoon' : 'evening'
}

/** The lock-screen clock and a greeting that follows the time of day. */
export function DeskClock() {
  const { t, i18n } = useTranslation('auth')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), TICK_MS)
    return () => window.clearInterval(timer)
  }, [])

  const locale = i18n.language.startsWith('en') ? 'en-GB' : 'vi-VN'

  return (
    <div>
      <p className="text-sm font-semibold text-text-muted capitalize">
        {now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
      <p className="desk-time text-7xl leading-none font-extrabold tracking-tighter tabular-nums xl:text-8xl">
        {now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
      </p>
      <p className="mt-3 text-lg font-bold">{t(`layout.greeting.${partOfDay(now.getHours())}`)}</p>
      <p className="text-sm text-text-muted">{t('layout.waiting')}</p>
    </div>
  )
}
