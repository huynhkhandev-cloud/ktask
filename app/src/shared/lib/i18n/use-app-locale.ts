import { useTranslation } from 'react-i18next'
import { type AppLocale, applyDocumentLocale, writeStoredLocale } from './locale'

export function useAppLocale() {
  const { i18n } = useTranslation('common')
  const locale: AppLocale = i18n.language.startsWith('en') ? 'en' : 'vi'

  const setLocale = (next: AppLocale) => {
    writeStoredLocale(next)
    applyDocumentLocale(next)
    void i18n.changeLanguage(next)
  }

  return { locale, setLocale }
}
