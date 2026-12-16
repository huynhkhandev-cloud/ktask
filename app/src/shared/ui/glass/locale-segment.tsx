import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { useAppLocale } from '../../lib/i18n/use-app-locale'

const LOCALES = ['vi', 'en'] as const

/** Segmented control with a glass thumb that slides to the chosen language. */
export function LocaleSegment() {
  const { t } = useTranslation('common')
  const { locale, setLocale } = useAppLocale()

  return (
    <div role="group" aria-label={t('language.label')} className="lg-track flex h-9 rounded-full p-[3px]">
      {LOCALES.map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setLocale(value)}
          aria-pressed={locale === value}
          aria-label={t(`language.${value}`)}
          className={`relative isolate rounded-full px-2.5 text-xs font-bold uppercase transition-colors ${locale === value ? 'text-text' : 'text-text-muted hover:text-text'}`}
        >
          {locale === value ? (
            <motion.span
              layoutId="locale-thumb"
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              className="lg-thumb absolute inset-0 -z-10 rounded-full"
            />
          ) : null}
          {value}
        </button>
      ))}
    </div>
  )
}
