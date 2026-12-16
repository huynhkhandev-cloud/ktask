import { absoluteUrl, DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from './site'
import type { JsonLd } from './page-meta'

const context = 'https://schema.org'

export const organizationLd = (): JsonLd => ({
  '@context': context,
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: absoluteUrl('/favicon.svg'),
})

export const websiteLd = (): JsonLd => ({
  '@context': context,
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'vi-VN',
  publisher: { '@id': `${SITE_URL}/#organization` },
})

/** The product itself. The one offer is the free plan, the only price that is certain. */
export const softwareApplicationLd = (description: string): JsonLd => ({
  '@context': context,
  '@type': 'SoftwareApplication',
  name: SITE_NAME,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description,
  url: SITE_URL,
  image: absoluteUrl(DEFAULT_OG_IMAGE),
  inLanguage: ['vi-VN', 'en'],
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND', url: absoluteUrl('/bang-gia') },
})

export interface FaqItem {
  readonly question: string
  readonly answer: string
}

export const faqLd = (items: readonly FaqItem[]): JsonLd => ({
  '@context': context,
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
})

export interface Crumb {
  readonly name: string
  readonly path: string
}

export const breadcrumbLd = (crumbs: readonly Crumb[]): JsonLd => ({
  '@context': context,
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: crumb.name,
    item: absoluteUrl(crumb.path),
  })),
})

export const articleLd = (input: {
  readonly title: string
  readonly description: string
  readonly path: string
  readonly image?: string
  readonly publishedTime: string
  readonly modifiedTime?: string
}): JsonLd => ({
  '@context': context,
  '@type': 'Article',
  headline: input.title,
  description: input.description,
  mainEntityOfPage: absoluteUrl(input.path),
  image: absoluteUrl(input.image ?? DEFAULT_OG_IMAGE),
  datePublished: input.publishedTime,
  dateModified: input.modifiedTime ?? input.publishedTime,
  inLanguage: 'vi-VN',
  author: { '@type': 'Organization', name: SITE_NAME },
  publisher: { '@id': `${SITE_URL}/#organization` },
})
