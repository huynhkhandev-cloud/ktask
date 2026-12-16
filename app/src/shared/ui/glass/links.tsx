import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function PrimaryLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex h-11 items-center rounded-full bg-[var(--cta)] px-6 text-sm font-semibold whitespace-nowrap text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-10px_#d63a00] transition-transform hover:-translate-y-0.5 active:scale-[0.97]"
    >
      {children}
    </Link>
  )
}
