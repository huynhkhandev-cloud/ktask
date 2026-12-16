import { configure } from '@testing-library/react'

// Screens and their translations are separate chunks, so the first render of a
// route can take longer than the 1s default when the machine is busy.
configure({ asyncUtilTimeout: 5000 })

// jsdom has no layout, so nothing ever scrolls into view.
class IdleIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
globalThis.IntersectionObserver ??=
  IdleIntersectionObserver as unknown as typeof IntersectionObserver
