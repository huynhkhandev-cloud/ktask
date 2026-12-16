import { useTranslation } from 'react-i18next'
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  formatVnd,
} from './formatters'

export function useFormatters() {
  const { i18n } = useTranslation()
  const locale = i18n.language || 'vi'
  return {
    locale,
    formatDate: (v: Date | string | number) => formatDate(v, locale),
    formatDateTime: (v: Date | string | number) => formatDateTime(v, locale),
    formatRelativeTime: (v: Date | string | number) =>
      formatRelativeTime(v, locale),
    formatNumber: (v: number) => formatNumber(v, locale),
    formatPercent: (v: number) => formatPercent(v, locale),
    formatFileSize: (v: number) => formatFileSize(v, locale),
    formatVnd: (v: number) => formatVnd(v, locale),
  }
}
