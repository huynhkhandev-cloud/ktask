export function Switch({
  checked,
  onChange,
  label,
  className = '',
  disabled = false,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  className?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-left text-xs font-bold hover:border-accent disabled:opacity-60 ${className}`}
    >
      {label}
      <span className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? 'bg-[#d63a00]' : 'bg-slate-400/50'}`} aria-hidden="true">
        <span className={`size-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  )
}
