import * as RadixTooltip from '@radix-ui/react-tooltip'
import type { ReactNode } from 'react'

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <RadixTooltip.Provider delayDuration={300}>{children}</RadixTooltip.Provider>
}

export function Tooltip({
  content,
  shortcut,
  side,
  children,
}: {
  content: string
  shortcut?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  children: ReactNode
}) {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          side={side}
          sideOffset={10}
          className="z-50 flex items-center gap-3 rounded-full bg-[#0d0d0f] px-3.5 py-2 text-[13px] font-semibold text-white shadow-[0_12px_28px_-10px_rgb(0_0_0/0.45)]"
        >
          {content}
          {shortcut ? (
            <kbd className="rounded-full bg-white/20 px-2 py-0.5 font-sans text-xs">{shortcut}</kbd>
          ) : null}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  )
}
