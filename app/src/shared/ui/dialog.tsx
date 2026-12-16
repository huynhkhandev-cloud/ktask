import { useTranslation } from 'react-i18next'
import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import './dialog.css'

export function Dialog({
  open,
  onClose,
  title,
  description,
  maxWidth = 'md',
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  maxWidth?: 'md' | 'lg' | 'xl' | '2xl' | '4xl'
  children: ReactNode
}) {
  const { t } = useTranslation('common')
  const widthClass = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth]

  return (
    <RadixDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay fixed inset-0 z-50" />
        <RadixDialog.Content
          aria-describedby={description ? undefined : undefined}
          onEscapeKeyDown={(event) => {
            const popover = (event.target as Element).closest<HTMLElement>('[popover]')
            if (!popover) return
            event.preventDefault()
            popover.hidePopover()
          }}
          className={`dialog-panel fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-2rem)] ${widthClass} -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[28px] border border-line bg-surface focus:outline-none`}
        >
          <div className="dialog-head flex items-start justify-between gap-4 px-7 pt-6 pb-5">
            <div>
              <RadixDialog.Title className="font-display text-xl font-extrabold tracking-tight">
                {title}
              </RadixDialog.Title>
              {description && (
                <RadixDialog.Description className="mt-1.5 text-sm text-text-muted">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close asChild>
              <button
                type="button"
                aria-label={t('actions.closeDialog')}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted transition-colors hover:text-text"
              >
                <X className="size-4" />
              </button>
            </RadixDialog.Close>
          </div>
          <div className="overflow-y-auto px-7 pt-1 pb-7">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
