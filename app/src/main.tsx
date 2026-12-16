import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import i18n from 'i18next'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, matchRoutes } from 'react-router'
import { Providers } from './app/providers'
import { routes } from './app/router'
import './styles/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

/**
 * A public page arrives as prerendered HTML. Loading what its route needs before
 * the first render keeps the page on screen instead of a spinner replacing it.
 */
async function loadFirstRoute(): Promise<void> {
  try {
    await loadMatchedRoutes()
  } catch {
    // The router loads the route itself, this only saves the flash of a spinner.
  }
}

async function loadMatchedRoutes(): Promise<void> {
  const matches = matchRoutes(routes, window.location) ?? []
  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy !== 'function') return
      const loaded = await route.lazy()
      Object.assign(route, loaded, { lazy: undefined })
    }),
  )
  const namespaces = matches.flatMap(
    ({ route }) => (route.handle as { namespaces?: string[] } | undefined)?.namespaces ?? [],
  )
  if (namespaces.length > 0) await i18n.loadNamespaces(namespaces)
}

async function start(root: HTMLElement): Promise<void> {
  await loadFirstRoute()
  createRoot(root).render(
    <StrictMode>
      <Providers router={createBrowserRouter(routes)} />
    </StrictMode>,
  )
}

void start(root)
