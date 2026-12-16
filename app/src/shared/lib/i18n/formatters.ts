import type { AppLocale } from './locale'

const INTL_LOCALE: Record<AppLocale, string> = {
  vi: 'vi-VN',
  en: 'en-US',
}

function toTag(locale: string): string {
  return locale.startsWith('en') ? INTL_LOCALE.en : INTL_LOCALE.vi
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value)
}

export function formatDate(value: Date | string | number, locale: string): string {
  const date = toDate(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(toTag(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatDateTime(
  value: Date | string | number,
  locale: string,
): string {
  const date = toDate(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(toTag(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatRelativeTime(
  value: Date | string | number,
  locale: string,
  now: Date = new Date(),
): string {
  const date = toDate(value)
  if (Number.isNaN(date.getTime())) return '—'
  const diffSec = Math.round((date.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(diffSec)
  const rtf = new Intl.RelativeTimeFormat(toTag(locale), { numeric: 'auto' })
  if (abs < 60) return rtf.format(diffSec, 'second')
  const diffMin = Math.round(diffSec / 60)
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute')
  const diffHr = Math.round(diffMin / 60)
  if (Math.abs(diffHr) < 24) return rtf.format(diffHr, 'hour')
  const diffDay = Math.round(diffHr / 24)
  return rtf.format(diffDay, 'day')
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(toTag(locale)).format(value)
}

export function formatPercent(ratioOrPercent: number, locale: string): string {
  const fraction = ratioOrPercent > 1 ? ratioOrPercent / 100 : ratioOrPercent
  return new Intl.NumberFormat(toTag(locale), {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(fraction)
}

export function formatFileSize(bytes: number, locale: string): string {
  if (bytes < 1024) return `${formatNumber(bytes, locale)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${new Intl.NumberFormat(toTag(locale), { maximumFractionDigits: 1 }).format(kb)} KB`
  const mb = kb / 1024
  if (mb < 1024) return `${new Intl.NumberFormat(toTag(locale), { maximumFractionDigits: 1 }).format(mb)} MB`
  const gb = mb / 1024
  return `${new Intl.NumberFormat(toTag(locale), { maximumFractionDigits: 2 }).format(gb)} GB`
}

export function formatVnd(amount: number, locale: string): string {
  return new Intl.NumberFormat(toTag(locale), {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount)
}
