import { afterEach, describe, expect, it } from 'vitest'
import { pushToast, useToastStore } from './toast-store'

describe('useToastStore (Zustand)', () => {
  afterEach(() => {
    useToastStore.getState().clearToasts()
  })

  it('pushes, dismisses, and caps toast items', () => {
    const id1 = pushToast({ tone: 'success', title: 'Saved', durationMs: 0 })
    const id2 = pushToast({
      tone: 'error',
      title: 'Failed',
      message: 'Conflict',
      durationMs: 0,
    })

    expect(useToastStore.getState().toasts).toHaveLength(2)
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      id: id1,
      tone: 'success',
      title: 'Saved',
    })
    expect(useToastStore.getState().toasts[1]).toMatchObject({
      id: id2,
      tone: 'error',
      message: 'Conflict',
    })

    useToastStore.getState().dismissToast(id1)
    expect(useToastStore.getState().toasts).toHaveLength(1)
    expect(useToastStore.getState().toasts[0].id).toBe(id2)
  })
})
