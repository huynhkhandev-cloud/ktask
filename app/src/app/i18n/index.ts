import i18n, { type BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import {
  type AppLocale,
  applyDocumentLocale,
  detectInitialLocale,
  writeStoredLocale,
} from '../../shared/lib/i18n/locale'
import commonEn from '../../shared/locales/en/common.json'
import shellEn from '../../shared/locales/en/shell.json'
import commonVi from '../../shared/locales/vi/common.json'
import shellVi from '../../shared/locales/vi/shell.json'

export const I18N_RESOURCES = {
  en: {
    common: commonEn,
    shell: shellEn,
  },
  vi: {
    common: commonVi,
    shell: shellVi,
  },
} as const

// Feature namespaces are separate chunks, fetched when a screen first asks for one.
const featureLocales = import.meta.glob<Record<string, unknown>>(
  '../../features/*/locales/{vi,en}.json',
  { import: 'default' },
)

const featureBackend: BackendModule = {
  type: 'backend',
  init: () => {},
  read(language, namespace, callback) {
    const load =
      featureLocales[
        `../../features/${toKebabCase(namespace)}/locales/${language}.json`
      ]
    if (!load) {
      callback(new Error(`No locale file for ${language}/${namespace}.`), null)
      return
    }
    load().then(
      (messages) => callback(null, messages),
      (error: Error) => callback(error, null),
    )
  },
}

function toKebabCase(namespace: string): string {
  return namespace.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

// Component tests run in English per docs/features/18-internationalization.md;
// runtime uses saved choice -> browser language -> Vietnamese default.
const isTestMode = import.meta.env.MODE === 'test'
const initialLocale: AppLocale = isTestMode
  ? 'en'
  : detectInitialLocale({ fallback: 'vi' })

if (!i18n.isInitialized) {
  void i18n.use(featureBackend).use(initReactI18next).init({
    resources: I18N_RESOURCES,
    partialBundledLanguages: true,
    lng: initialLocale,
    fallbackLng: 'en',
    defaultNS: 'common',
    ns: ['common', 'shell'],
    interpolation: { escapeValue: false },
  })
}

applyDocumentLocale(initialLocale)

i18n.on('languageChanged', (lng) => {
  const normalized: AppLocale = lng.startsWith('en') ? 'en' : 'vi'
  applyDocumentLocale(normalized)
})

export function changeAppLocale(locale: AppLocale): Promise<unknown> {
  writeStoredLocale(locale)
  applyDocumentLocale(locale)
  return i18n.changeLanguage(locale)
}

export { i18n }
