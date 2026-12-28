import { Check, Landmark, Lock, ShieldCheck } from 'lucide-react'

import { LOAN_STEPS, TOTAL_STEPS } from '../../config/steps'

interface SidebarStepperProps {
  currentStep: number
  completedSteps: number[]
  draftId: string
  lastSavedAt: string | null
  canSelectStep: (stepIndex: number) => boolean
  onStepSelect: (stepIndex: number) => void
}

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not validated yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Saved'
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function SidebarStepper({
  currentStep,
  completedSteps,
  draftId,
  lastSavedAt,
  canSelectStep,
  onStepSelect,
}: SidebarStepperProps) {
  const progressPercent = Math.round((completedSteps.length / TOTAL_STEPS) * 100)

  return (
    <aside className="hidden lg:flex lg:w-76 xl:w-82 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/90 lg:bg-white">
      <div className="sticky top-0 flex h-screen flex-col">
        {/* Brand Header */}
        <div className="border-b border-slate-100 px-5 pt-4 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <Landmark className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base font-bold tracking-tight text-slate-900 leading-none">
                LoanFlow
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                Digital Lending Suite
              </p>
            </div>
          </div>

          {/* Progress summary */}
          <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Application progress</span>
              <span className="tabular-nums font-semibold text-blue-700">
                {completedSteps.length}/{TOTAL_STEPS}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Draft{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {draftId}
                </span>
              </span>
              <span className="tabular-nums">{formatSavedTime(lastSavedAt)}</span>
            </div>
          </div>
        </div>

        {/* Step Navigation */}
        <nav
          aria-label="Loan application steps"
          className="sidebar-scroll flex-1 overflow-y-auto px-3.5 py-3"
        >
          <ol className="relative space-y-0.5">
            {LOAN_STEPS.map((step, idx) => {
              const isActive = step.index === currentStep
              const isCompleted = completedSteps.includes(step.index)
              const isClickable = canSelectStep(step.index)
              const isLast = idx === LOAN_STEPS.length - 1

              return (
                <li key={step.id} className="relative">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={[
                        'absolute top-8 left-[21px] h-[calc(100%-1.15rem)] w-px transition-colors',
                        isCompleted ? 'bg-emerald-300' : 'bg-slate-200',
                      ].join(' ')}
                    />
                  )}
                  <button
                    type="button"
                    disabled={!isClickable}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => onStepSelect(step.index)}
                    title={
                      isClickable
                        ? `Go to step ${step.index + 1}: ${step.title}`
                        : 'Complete previous steps to unlock'
                    }
                    className={[
                      'group relative flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40',
                      isActive
                        ? 'bg-blue-50/90 ring-1 ring-blue-200/80'
                        : isClickable
                          ? 'cursor-pointer hover:bg-slate-50'
                          : 'cursor-not-allowed opacity-65',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'relative z-10 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-all',
                        isCompleted && !isActive
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : isActive
                            ? 'bg-blue-600 text-white ring-4 ring-blue-600/15'
                            : isClickable
                              ? 'border border-slate-300 bg-white text-slate-700 group-hover:border-blue-400'
                              : 'border border-slate-200 bg-slate-50 text-slate-400',
                      ].join(' ')}
                    >
                      {isCompleted && !isActive ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      ) : !isClickable ? (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        step.index + 1
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={[
                            'truncate text-[13px] font-semibold leading-tight',
                            isActive
                              ? 'text-blue-900'
                              : isCompleted
                                ? 'text-slate-900'
                                : 'text-slate-600',
                          ].join(' ')}
                        >
                          {step.title}
                        </span>
                        {step.plannedPart && (
                          <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            {step.plannedPart}
                          </span>
                        )}
                      </div>
                      <p
                        className={[
                          'mt-0.5 text-[11px] font-medium leading-tight',
                          isActive
                            ? 'text-blue-700'
                            : isCompleted
                              ? 'text-emerald-700'
                              : 'text-slate-400',
                        ].join(' ')}
                      >
                        {isActive
                          ? 'In progress'
                          : isCompleted
                            ? 'Completed'
                            : 'Upcoming'}
                      </p>
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        {/* Footer note */}
        <div className="border-t border-slate-100 px-5 py-3">
          <div className="flex items-start gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <p className="leading-snug">
              Part 1 architecture preview. Validation runs per step before unlocking
              subsequent stages.
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}
