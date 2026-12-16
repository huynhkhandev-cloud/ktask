import { useEffect } from 'react'
import { buildHeadTags, SEO_ATTR } from './head'
import type { PageMeta } from './page-meta'

/**
 * Keeps the document head in step with the page on the client. The prerender
 * writes the same tags into the HTML, so a crawler that never runs scripts sees
 * what a visitor's browser ends up with.
 */
export function Seo({ page }: { page: PageMeta }) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = page.title

    document.head.querySelectorAll(`[${SEO_ATTR}]`).forEach((node) => node.remove())
    for (const { tag, attrs, text } of buildHeadTags(page)) {
      const element = document.createElement(tag)
      for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value)
      element.setAttribute(SEO_ATTR, '')
      if (text) element.textContent = text
      document.head.appendChild(element)
    }

    return () => {
      document.title = previousTitle
      document.head.querySelectorAll(`[${SEO_ATTR}]`).forEach((node) => node.remove())
    }
  }, [page])

  return null
}
