import * as RadixDropdown from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'

export const DropdownMenu = RadixDropdown.Root
export const DropdownMenuTrigger = RadixDropdown.Trigger

export function DropdownMenuContent({
  children,
  align = 'end',
  className = '',
}: {
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        align={align}
        sideOffset={10}
        className={`z-50 min-w-48 rounded-2xl border border-line bg-surface p-1.5 text-sm shadow-[0_24px_48px_-20px_rgb(0_0_0/0.35)] ${className}`}
      >
        {children}
      </RadixDropdown.Content>
    </RadixDropdown.Portal>
  )
}

export function DropdownMenuItem({
  children,
  onSelect,
  disabled,
  className = '',
}: {
  children: ReactNode
  onSelect?: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <RadixDropdown.Item
      disabled={disabled}
      onSelect={onSelect}
      className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-text outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted ${className}`}
    >
      {children}
    </RadixDropdown.Item>
  )
}

export function DropdownMenuSeparator() {
  return <RadixDropdown.Separator className="my-1 h-px bg-line" />
}
