import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary:
    'border border-accent bg-accent text-white hover:bg-accent-strong hover:border-accent-strong',
  secondary:
    'border border-line bg-surface text-text hover:border-accent hover:bg-surface-muted',
  ghost:
    'border border-transparent bg-transparent text-text-muted hover:bg-surface-muted hover:text-text',
  danger:
    'border border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600 hover:text-white dark:text-red-300',
}

const SIZES: Record<Size, string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  )
}
