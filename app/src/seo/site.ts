/**
 * The public origin, with no trailing slash. Canonical URLs, Open Graph URLs,
 * the sitemap and robots.txt are all built from it.
 */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ?? 'https://tasks.kwork.io.vn'
).replace(/\/+$/, '')

export const SITE_NAME = 'Ktask'
export const SITE_LOCALE = 'vi_VN'
export const DEFAULT_OG_IMAGE = '/og-default.jpg'
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const

export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return `${SITE_URL}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`
}
