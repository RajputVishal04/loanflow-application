import type { ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean
  children: ReactNode
}

export function SelectInput({
  hasError = false,
  className = '',
  children,
  ...props
}: SelectInputProps) {
  const borderClass = hasError
    ? 'border-rose-400 bg-rose-50/30 text-slate-900 focus:border-rose-500 focus:ring-rose-500/20'
    : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'

  return (
    <div className="relative">
      <select
        {...props}
        aria-invalid={hasError || undefined}
        style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none' }}
        className={[
          'block h-11 w-full appearance-none rounded-xl border px-3.5 pr-10 text-sm leading-[2.625rem] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500',
          borderClass,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  )
}
