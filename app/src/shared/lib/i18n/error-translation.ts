import type { TFunction } from 'i18next'
import { ApiError } from '../api-client'

/** Translates known API error codes in the active locale, falling back to server message. */
export function translateApiError(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    if (error.code) {
      const key = `errors.codes.${error.code}`
      const translated = t(key, {
        ns: 'common',
        defaultValue: '',
        ...(error.details ?? {}),
      })
      if (translated) return translated
    }
    return error.message
  }
  if (error instanceof Error) return error.message
  return t('errors.unexpected', { ns: 'common' })
}
