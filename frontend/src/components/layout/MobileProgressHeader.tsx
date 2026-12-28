import { useEffect, useRef } from 'react'
import { Check, Landmark } from 'lucide-react'

import { LOAN_STEPS, TOTAL_STEPS } from '../../config/steps'

interface MobileProgressHeaderProps {
  currentStep: number
  completedSteps: number[]
  draftId: string
  canSelectStep: (stepIndex: number) => boolean
  onStepSelect: (stepIndex: number) => void
}

export function MobileProgressHeader({
  currentStep,
  completedSteps,
  draftId,
  canSelectStep,
  onStepSelect,
}: MobileProgressHeaderProps) {
  const activeChipRef = useRef<HTMLButtonElement | null>(null)
  const progressPercent = Math.round(((currentStep + 1) / TOTAL_STEPS) * 100)

  useEffect(() => {
    activeChipRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    })
  }, [currentStep])

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
      <div className="flex items-center justify-between px-4 pt-3 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Landmark className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-slate-900 leading-none">
              LoanFlow
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-medium text-slate-500">
              {draftId}
            </p>
          </div>
        </div>
        <span className="tabular-nums rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
          Step {currentStep + 1} of {TOTAL_STEPS}
        </span>
      </div>

      {/* Progress Track */}
      <div className="h-1 w-full bg-slate-100">
        <div
          className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Horizontal Step Strip */}
      <nav
        aria-label="Mobile loan application steps"
        className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 py-2.5"
      >
        {LOAN_STEPS.map((step) => {
          const isActive = step.index === currentStep
          const isCompleted = completedSteps.includes(step.index)
          const isClickable = canSelectStep(step.index)

          return (
            <button
              key={step.id}
              ref={isActive ? activeChipRef : null}
              type="button"
              disabled={!isClickable}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => onStepSelect(step.index)}
              className={[
                'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all',
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : isCompleted
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : isClickable
                      ? 'bg-slate-100 text-slate-700'
                      : 'cursor-not-allowed bg-slate-50 text-slate-400 ring-1 ring-slate-200/70',
              ].join(' ')}
            >
              {isCompleted && !isActive ? (
                <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <span className="tabular-nums opacity-80">{step.index + 1}.</span>
              )}
              <span>{step.shortLabel}</span>
            </button>
          )
        })}
      </nav>
    </header>
  )
}
