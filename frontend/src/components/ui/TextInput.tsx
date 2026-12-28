import type { InputHTMLAttributes, ReactNode } from 'react'

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean
  leadingAddon?: ReactNode
  trailingAddon?: ReactNode
  monospace?: boolean
}

export function TextInput({
  hasError = false,
  leadingAddon,
  trailingAddon,
  monospace = false,
  className = '',
  ...props
}: TextInputProps) {
  const borderClass = hasError
    ? 'border-rose-400 bg-rose-50/30 text-slate-900 focus:border-rose-500 focus:ring-rose-500/20'
    : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'

  return (
    <div className="relative flex items-center">
      {leadingAddon && (
        <span className="pointer-events-none absolute left-3.5 flex items-center text-sm font-medium text-slate-500">
          {leadingAddon}
        </span>
      )}
      <input
        {...props}
        aria-invalid={hasError || undefined}
        className={[
          'block h-11 w-full rounded-xl border text-sm shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors outline-none placeholder:text-slate-400 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500',
          borderClass,
          leadingAddon ? 'pl-10' : 'px-3.5',
          trailingAddon ? 'pr-12' : 'pr-3.5',
          monospace ? 'font-mono tracking-wider' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      />
      {trailingAddon && (
        <span className="absolute right-3.5 flex items-center text-xs font-medium text-slate-500">
          {trailingAddon}
        </span>
      )}
    </div>
  )
}
