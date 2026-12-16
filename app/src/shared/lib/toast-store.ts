import { create } from 'zustand'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  readonly id: string
  readonly tone: ToastTone
  readonly title: string
  readonly message?: string
}

interface ToastState {
  readonly toasts: readonly ToastItem[]
  pushToast: (input: {
    tone?: ToastTone
    title: string
    message?: string
    durationMs?: number
  }) => string
  dismissToast: (id: string) => void
  clearToasts: () => void
}

let seq = 0

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  pushToast: ({ tone = 'info', title, message, durationMs = 4500 }) => {
    seq += 1
    const id = `toast-${seq}`
    set((state) => ({
      toasts: [...state.toasts.slice(-4), { id, tone, title, message }],
    }))
    if (durationMs > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((item) => item.id !== id),
        }))
      }, durationMs)
    }
    return id
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}))

export const pushToast = (input: {
  tone?: ToastTone
  title: string
  message?: string
  durationMs?: number
}) => useToastStore.getState().pushToast(input)
