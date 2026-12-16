import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MarkdownView } from './markdown-view'

describe('MarkdownView', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders headings, lists, and GFM tables cleanly', () => {
    render(
      <MarkdownView
        content={`# Architecture\n\n- First item\n- Second item\n\n| Service | Status |\n| --- | --- |\n| API | Ready |`}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Architecture' })).toBeDefined()
    expect(screen.getByText('First item')).toBeDefined()
    expect(screen.getByRole('table')).toBeDefined()
    expect(screen.getByText('Ready')).toBeDefined()
  })

  it('sanitizes XSS script tags and javascript: links', () => {
    const { container } = render(
      <MarkdownView
        content={`Hello <script>window.__xss=1</script> [click](javascript:alert(1))`}
      />,
    )
    expect(container.querySelector('script')).toBeNull()
    const links = container.querySelectorAll('a')
    for (const a of links) {
      expect(a.getAttribute('href') ?? '').not.toMatch(/^javascript:/i)
    }
  })

  it('shows empty text when content is blank', () => {
    render(<MarkdownView content="   " emptyText="Empty wiki page" />)
    expect(screen.getByText('Empty wiki page')).toBeDefined()
  })
})
