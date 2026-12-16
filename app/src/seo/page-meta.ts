export type JsonLd = Readonly<Record<string, unknown>>

/** Everything a crawler, a link preview or an ad reviewer reads about one page. */
export interface PageMeta {
  /** Site path, starting with "/". The canonical URL is built from it. */
  readonly path: string
  readonly title: string
  readonly description: string
  /** Site path or absolute URL of a 1200x630 image. */
  readonly image?: string
  readonly type?: 'website' | 'article'
  readonly jsonLd?: readonly JsonLd[]
  /** Keeps the page out of search results. Pages in the app shell set it. */
  readonly noindex?: boolean
  readonly publishedTime?: string
  readonly modifiedTime?: string
  /** Sitemap hints. */
  readonly changefreq?: 'daily' | 'weekly' | 'monthly' | 'yearly'
  readonly priority?: number
}

/** What a public route carries in `handle`, read by the client and the prerender. */
export interface PublicRouteHandle {
  readonly seo: PageMeta
  /** i18n namespaces the page needs, loaded before the first paint. */
  readonly namespaces?: readonly string[]
}
