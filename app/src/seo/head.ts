import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  OG_IMAGE_SIZE,
  SITE_LOCALE,
  SITE_NAME,
} from './site'
import type { PageMeta } from './page-meta'

export interface HeadTag {
  readonly tag: 'meta' | 'link' | 'script'
  readonly attrs: Readonly<Record<string, string>>
  /** Body of a script tag. */
  readonly text?: string
}

/** Marks tags this module owns, so they can be replaced without touching others. */
export const SEO_ATTR = 'data-seo'

const meta = (key: 'name' | 'property', name: string, content: string): HeadTag => ({
  tag: 'meta',
  attrs: { [key]: name, content },
})

export function buildHeadTags(page: PageMeta): HeadTag[] {
  const url = absoluteUrl(page.path)
  const image = absoluteUrl(page.image ?? DEFAULT_OG_IMAGE)
  const tags: HeadTag[] = [
    meta('name', 'description', page.description),
    meta(
      'name',
      'robots',
      page.noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1',
    ),
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:locale', SITE_LOCALE),
    meta('property', 'og:type', page.type ?? 'website'),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', String(OG_IMAGE_SIZE.width)),
    meta('property', 'og:image:height', String(OG_IMAGE_SIZE.height)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image),
  ]
  if (page.type === 'article') {
    if (page.publishedTime) {
      tags.push(meta('property', 'article:published_time', page.publishedTime))
    }
    if (page.modifiedTime) {
      tags.push(meta('property', 'article:modified_time', page.modifiedTime))
    }
  }
  for (const data of page.jsonLd ?? []) {
    tags.push({
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      text: JSON.stringify(data),
    })
  }
  return tags
}

const escapeAttr = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')

const escapeText = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** JSON inside a script must not be able to close the tag. */
const escapeScript = (value: string) => value.replace(/</g, '\\u003c')

/** The head markup for the prerender: the title plus every tag, marked as owned. */
export function renderHeadHtml(page: PageMeta): string {
  const lines = [`<title>${escapeText(page.title)}</title>`]
  for (const { tag, attrs, text } of buildHeadTags(page)) {
    const attributes = Object.entries({ ...attrs, [SEO_ATTR]: '' })
      .map(([key, value]) => (value === '' ? key : `${key}="${escapeAttr(value)}"`))
      .join(' ')
    lines.push(
      tag === 'script'
        ? `<script ${attributes}>${escapeScript(text ?? '')}</script>`
        : `<${tag} ${attributes}>`,
    )
  }
  return lines.join('\n    ')
}
