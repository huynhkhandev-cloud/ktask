import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from 'i18next'
import { renderToString } from 'react-dom/server'
import {
  createStaticHandler,
  createStaticRouter,
  matchRoutes,
  type RouteObject,
  StaticRouterProvider,
} from 'react-router'
import './app/i18n'
import { PUBLIC_SEGMENTS } from './app/public-routes'
import { routes } from './app/router'
import { allPublicPages } from './features/marketing/content/page-meta'
import { TooltipProvider } from './shared/ui/tooltip'

export { renderHeadHtml } from './seo/head'
export { allPublicPages }

const ORIGIN = 'http://prerender.local'

function namespacesOf(path: string): string[] {
  return (matchRoutes(routes, path) ?? []).flatMap(
    (match) => (match.route.handle as { namespaces?: string[] } | undefined)?.namespaces ?? [],
  )
}

/** The body markup of one public page, rendered in Vietnamese. */
export async function renderPage(path: string): Promise<string> {
  await i18n.changeLanguage('vi')
  await i18n.loadNamespaces(['common', 'shell', ...namespacesOf(path)])

  const handler = createStaticHandler(routes)
  const context = await handler.query(new Request(`${ORIGIN}${path}`))
  if (context instanceof Response) {
    throw new Error(`Prerender of ${path} answered with HTTP ${context.status}.`)
  }
  if (context.statusCode !== 200) {
    throw new Error(`Prerender of ${path} ended with HTTP ${context.statusCode}.`)
  }

  const router = createStaticRouter(handler.dataRoutes, context)
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

/**
 * First path segments of the routes that belong to the app shell, as the web
 * server needs them: the shell answers these paths, and a path nobody owns is a 404.
 */
export function appRouteSegments(): string[] {
  const segments = new Set<string>()
  const walk = (list: readonly RouteObject[]) => {
    for (const route of list) {
      const match = /^\/([^/*:]+)/.exec(route.path ?? '')
      if (match) segments.add(match[1])
      if (route.children) walk(route.children)
    }
  }
  walk(routes)
  for (const segment of PUBLIC_SEGMENTS) segments.delete(segment)
  return [...segments].sort()
}
