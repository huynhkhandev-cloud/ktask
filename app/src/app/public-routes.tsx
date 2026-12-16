// Loaded with the main bundle so the prerendered pages are styled before any lazy chunk.
import '../shared/ui/glass/glass.css'
import '../features/marketing/marketing.css'
import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router'

type MarketingRoutes = typeof import('../features/marketing/routes')

/** A route whose page loads on demand. The prerender resolves it before it renders. */
function marketingRoute(
  path: string,
  pick: (routes: MarketingRoutes) => ComponentType,
): RouteObject {
  return {
    path,
    lazy: async () => ({
      Component: pick(await import('../features/marketing/routes')),
    }),
  }
}

/**
 * Pages anyone can open and a search engine should index. Their paths and head
 * tags are listed in features/marketing/content/page-meta.ts, which the prerender
 * and the sitemap read, so a path added here must be added there too.
 */
export const publicRoutes: RouteObject[] = [
  marketingRoute('/bang-gia', (m) => m.PricingRoute),
  marketingRoute('/giai-phap/:slug', (m) => m.SolutionRoute),
  marketingRoute('/blog', (m) => m.BlogIndexRoute),
  marketingRoute('/blog/:slug', (m) => m.BlogPostRoute),
  marketingRoute('/dieu-khoan', (m) => m.TermsRoute),
  marketingRoute('/chinh-sach-bao-mat', (m) => m.PrivacyRoute),
]

/** First path segments of the public pages: the app shell must not claim them. */
export const PUBLIC_SEGMENTS = ['bang-gia', 'giai-phap', 'blog', 'dieu-khoan', 'chinh-sach-bao-mat']
