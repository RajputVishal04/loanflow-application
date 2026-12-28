import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  RotateCcw,
} from 'lucide-react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'

import { getStepFields, LOAN_STEPS, TOTAL_STEPS } from '../config/steps'
import { formatINR, LOAN_PRODUCTS } from '../constants/loanOptions'
import {
  getApplicationDraftApi,
  saveApplicationDraftApi,
  type ApplicationStatus,
} from '../lib/api'
import {
  defaultLoanValues,
  loanSchema,
  type LoanApplicationFormValues,
} from '../schemas/loanSchema'
import {
  DRAFT_DATA_STORAGE_KEY,
  DRAFT_ID_STORAGE_KEY,
  isValidUuid,
  useLoanStore,
} from '../store/useLoanStore'
import { MobileProgressHeader } from './layout/MobileProgressHeader'
import { SidebarStepper } from './layout/SidebarStepper'
import { Step1LoanSelection } from './steps/Step1LoanSelection'
import { Step2PersonalDetails } from './steps/Step2PersonalDetails'
import { Step3KycVerification } from './steps/Step3KycVerification'
import { Step4AddressDetails } from './steps/Step4AddressDetails'
import { Step5EmploymentIncome } from './steps/Step5EmploymentIncome'
import { Step6LoanSpecificDetails } from './steps/Step6LoanSpecificDetails'
import { Step7DocumentUpload } from './steps/Step7DocumentUpload'
import { Step8ESignature } from './steps/Step8ESignature'
import { Step9ReviewPreApproval } from './steps/Step9ReviewPreApproval'

interface ResumeDraftCandidate {
  draftId: string
  currentStepIndex: number
  formData: Partial<LoanApplicationFormValues>
  status: ApplicationStatus
  savedAt: string
  source: 'backend' | 'localStorage'
}

function renderStepContent(stepIndex: number) {
  switch (stepIndex) {
    case 0:
      return <Step1LoanSelection />
    case 1:
      return <Step2PersonalDetails />
    case 2:
      return <Step3KycVerification />
    case 3:
      return <Step4AddressDetails />
    case 4:
      return <Step5EmploymentIncome />
    case 5:
      return <Step6LoanSpecificDetails />
    case 6:
      return <Step7DocumentUpload />
    case 7:
      return <Step8ESignature />
    case 8:
      return <Step9ReviewPreApproval />
    default:
      return <Step1LoanSelection />
  }
}

function formatSavedClock(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function LoanApplicationShell() {
  const {
    currentStep,
    completedSteps,
    draftId,
    applicationStatus,
    saveStatus,
    lastSavedAt,
    setCurrentStep,
    setCompletedSteps,
    markStepCompleted,
    canNavigateToStep,
    goToNextStep,
    goToPreviousStep,
    setSaveStatus,
    setApplicationStatus,
    resetProgress,
  } = useLoanStore()

  const [resumeCandidate, setResumeCandidate] = useState<ResumeDraftCandidate | null>(
    null,
  )
  const isHydratingRef = useRef(false)
  const skipNextAutoSaveRef = useRef(true)

  const methods = useForm<LoanApplicationFormValues>({
    resolver: zodResolver(loanSchema),
    defaultValues: defaultLoanValues,
    mode: 'onTouched',
    shouldUnregister: false,
  })

  const { trigger, reset, control, watch, getValues } = methods
  const loanType = useWatch({ control, name: 'loanType' })
  const requestedAmount = useWatch({ control, name: 'requestedAmount' })
  const tenureMonths = useWatch({ control, name: 'tenureMonths' })

  const activeStep = LOAN_STEPS[currentStep] ?? LOAN_STEPS[0]
  const activeProduct = LOAN_PRODUCTS.find((item) => item.type === loanType)
  const isFirstStep = currentStep === 0
  const isLastStep = currentStep === TOTAL_STEPS - 1

  // -------------------------------------------------------------------------
  // Part 5: Initial Resume Detection (Backend first, fallback to localStorage)
  // -------------------------------------------------------------------------
  useEffect(() => {
    const storedId = (() => {
      try {
        return window.localStorage.getItem(DRAFT_ID_STORAGE_KEY)
      } catch {
        return null
      }
    })()

    if (!storedId || !isValidUuid(storedId)) return

    let cancelled = false
    const checkDraft = async () => {
      // 1. Try backend
      try {
        const remote = await getApplicationDraftApi(storedId)
        if (!cancelled && remote.form_data && Object.keys(remote.form_data).length > 0) {
          setResumeCandidate({
            draftId: remote.draft_id,
            currentStepIndex: Math.max(0, Math.min(remote.current_step - 1, TOTAL_STEPS - 1)),
            formData: remote.form_data as Partial<LoanApplicationFormValues>,
            status: remote.status,
            savedAt: remote.updated_at,
            source: 'backend',
          })
          return
        }
      } catch {
        // 404 or offline -> fallback to localStorage below
      }

      // 2. Fallback to localStorage
      try {
        const raw = window.localStorage.getItem(DRAFT_DATA_STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as {
            draftId?: string
            currentStep?: number
            formData?: Partial<LoanApplicationFormValues>
            status?: ApplicationStatus
            savedAt?: string
          }
          if (
            !cancelled &&
            parsed.draftId === storedId &&
            parsed.formData &&
            Object.keys(parsed.formData).length > 0
          ) {
            setResumeCandidate({
              draftId: storedId,
              currentStepIndex: Math.max(
                0,
                Math.min(parsed.currentStep ?? 0, TOTAL_STEPS - 1),
              ),
              formData: parsed.formData,
              status: parsed.status ?? 'DRAFT',
              savedAt: parsed.savedAt ?? new Date().toISOString(),
              source: 'localStorage',
            })
          }
        }
      } catch {
        // Ignore malformed localStorage
      }
    }

    void checkDraft()
    return () => {
      cancelled = true
    }
  }, [])

  // -------------------------------------------------------------------------
  // Part 5: Debounced Auto-Save (1500ms) to localStorage + PUT /api/applications/{draft_id}
  // -------------------------------------------------------------------------
  const persistDraft = useRef(async (formSnapshot: LoanApplicationFormValues) => {
    const {
      draftId: activeDraftId,
      currentStep: activeStepIdx,
      applicationStatus: activeStatus,
    } = useLoanStore.getState()

    if (activeStatus === 'SUBMITTED') return

    const nowIso = new Date().toISOString()
    try {
      window.localStorage.setItem(
        DRAFT_DATA_STORAGE_KEY,
        JSON.stringify({
          draftId: activeDraftId,
          currentStep: activeStepIdx,
          formData: formSnapshot,
          status: activeStatus,
          savedAt: nowIso,
        }),
      )
    } catch {
      // Ignore quota errors (e.g., large base64 previews)
    }

    setSaveStatus('saving')
    try {
      const saved = await saveApplicationDraftApi(activeDraftId, {
        current_step: activeStepIdx + 1,
        form_data: formSnapshot as unknown as Record<string, unknown>,
        status: activeStatus,
      })
      setSaveStatus('saved', saved.saved_at)
    } catch {
      setSaveStatus('error')
    }
  })

  useEffect(() => {
    let debounceTimer: number | undefined

    const subscription = watch(() => {
      if (isHydratingRef.current || resumeCandidate) return
      if (skipNextAutoSaveRef.current) {
        skipNextAutoSaveRef.current = false
        return
      }
      if (debounceTimer) window.clearTimeout(debounceTimer)
      debounceTimer = window.setTimeout(() => {
        void persistDraft.current(getValues())
      }, 1500)
    })

    return () => {
      subscription.unsubscribe()
      if (debounceTimer) window.clearTimeout(debounceTimer)
    }
  }, [watch, getValues, resumeCandidate])

  // Also trigger a debounced save when currentStep changes after navigation
  useEffect(() => {
    if (isHydratingRef.current || resumeCandidate || currentStep === 0) return
    const timer = window.setTimeout(() => {
      void persistDraft.current(getValues())
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [currentStep, getValues, resumeCandidate])

  const handleResumeDraft = () => {
    if (!resumeCandidate) return
    isHydratingRef.current = true
    const merged = {
      ...defaultLoanValues,
      ...resumeCandidate.formData,
    } as LoanApplicationFormValues
    reset(merged)
    const priorSteps = Array.from(
      { length: resumeCandidate.currentStepIndex },
      (_, idx) => idx,
    )
    setCompletedSteps(priorSteps)
    setCurrentStep(resumeCandidate.currentStepIndex)
    setApplicationStatus(resumeCandidate.status)
    setSaveStatus('saved', resumeCandidate.savedAt)
    setResumeCandidate(null)
    window.setTimeout(() => {
      isHydratingRef.current = false
    }, 200)
  }

  const handleStartFresh = () => {
    setResumeCandidate(null)
    skipNextAutoSaveRef.current = true
    reset(defaultLoanValues)
    resetProgress()
  }

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const validateCurrentStep = async (): Promise<boolean> => {
    const fieldsToValidate = getStepFields(currentStep, loanType)
    if (fieldsToValidate.length === 0) return true
    return trigger(fieldsToValidate, { shouldFocus: true })
  }

  const handleNext = async () => {
    const isValid = await validateCurrentStep()
    if (!isValid) return

    if (isLastStep) {
      markStepCompleted(currentStep)
      return
    }

    skipNextAutoSaveRef.current = false
    goToNextStep()
    scrollToTop()
  }

  const handlePrevious = () => {
    if (isFirstStep) return
    goToPreviousStep()
    scrollToTop()
  }

  const handleStepSelect = async (targetStepIndex: number) => {
    if (targetStepIndex === currentStep) return
    if (!canNavigateToStep(targetStepIndex)) return

    if (targetStepIndex < currentStep) {
      setCurrentStep(targetStepIndex)
      scrollToTop()
      return
    }

    const isValid = await validateCurrentStep()
    if (!isValid) return

    markStepCompleted(currentStep)
    setCurrentStep(targetStepIndex)
    scrollToTop()
  }

  const handleReset = () => {
    setResumeCandidate(null)
    skipNextAutoSaveRef.current = true
    reset(defaultLoanValues)
    resetProgress()
    scrollToTop()
  }

  const renderSaveIndicator = () => {
    if (saveStatus === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Saving…
        </span>
      )
    }
    if (saveStatus === 'saved' && lastSavedAt) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 tabular-nums">
          <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
          Saved at {formatSavedClock(lastSavedAt)}
        </span>
      )
    }
    if (saveStatus === 'error') {
      return (
        <span
          title="Saved locally; backend API unavailable"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700"
        >
          <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
          Saved locally
        </span>
      )
    }
    return null
  }

  return (
    <FormProvider {...methods}>
      <div className="min-h-screen bg-[var(--color-canvas)] lg:flex">
        {/* Desktop Left Stepper Sidebar */}
        <SidebarStepper
          currentStep={currentStep}
          completedSteps={completedSteps}
          draftId={draftId.slice(0, 8).toUpperCase()}
          lastSavedAt={lastSavedAt}
          canSelectStep={canNavigateToStep}
          onStepSelect={(stepIndex) => {
            void handleStepSelect(stepIndex)
          }}
        />

        {/* Main Column */}
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          {/* Mobile Header & Horizontal Progress */}
          <MobileProgressHeader
            currentStep={currentStep}
            completedSteps={completedSteps}
            draftId={draftId.slice(0, 8).toUpperCase()}
            canSelectStep={canNavigateToStep}
            onStepSelect={(stepIndex) => {
              void handleStepSelect(stepIndex)
            }}
          />

          {/* Desktop Slim Top Bar */}
          <header className="hidden border-b border-slate-200/80 bg-white/80 px-8 py-3.5 backdrop-blur lg:flex lg:items-center lg:justify-between">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-500">
                Step {currentStep + 1} of {TOTAL_STEPS}
              </span>
              <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
              <span className="font-semibold text-slate-800">{activeStep.title}</span>
              {currentStep > 0 && activeProduct && (
                <>
                  <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 tabular-nums">
                    {activeProduct.label} · {formatINR(requestedAmount)} · {tenureMonths} mo
                  </span>
                </>
              )}
              {applicationStatus === 'SUBMITTED' && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                  SUBMITTED
                </span>
              )}
            </div>

            <div className="flex items-center gap-4">
              {renderSaveIndicator()}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset draft
              </button>
            </div>
          </header>

          {/* Main Form Area */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
            <div className="mx-auto max-w-3xl space-y-5">
              {/* Resume Saved Application Banner */}
              {resumeCandidate && (
                <div
                  role="region"
                  aria-label="Resume saved application"
                  className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-bold text-blue-950">
                      Resume Saved Application
                    </p>
                    <p className="mt-0.5 text-xs text-blue-800">
                      Draft saved at{' '}
                      <span className="font-semibold">
                        {formatSavedClock(resumeCandidate.savedAt) || 'earlier'}
                      </span>{' '}
                      (Step {resumeCandidate.currentStepIndex + 1} of {TOTAL_STEPS}, source:{' '}
                      {resumeCandidate.source}).
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartFresh}
                      className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-blue-200 bg-white px-3.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                    >
                      Start Fresh
                    </button>
                    <button
                      type="button"
                      onClick={handleResumeDraft}
                      className="inline-flex h-9 cursor-pointer items-center rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                    >
                      Resume
                    </button>
                  </div>
                </div>
              )}

              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleNext()
                }}
              >
                <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.08)]">
                  {/* Step Card Header */}
                  <div className="border-b border-slate-100 px-6 pt-6 pb-5 sm:px-8 sm:pt-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                        Step {currentStep + 1} / {TOTAL_STEPS}
                      </span>
                      <div className="lg:hidden">{renderSaveIndicator()}</div>
                    </div>
                    <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
                      {activeStep.title}
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      {activeStep.description}
                    </p>
                  </div>

                  {/* Step Body */}
                  <div className="px-6 py-6 sm:px-8 sm:py-7">
                    {renderStepContent(currentStep)}
                  </div>
                </div>

                {/* Mobile Reset Control */}
                <div className="mt-4 flex justify-end lg:hidden">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset draft
                  </button>
                </div>
              </form>
            </div>
          </main>

          {/* Sticky Footer Controls */}
          <footer className="sticky bottom-0 z-20 border-t border-slate-200/90 bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
              <button
                type="button"
                disabled={isFirstStep}
                onClick={handlePrevious}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </button>

              <p className="hidden text-xs font-medium text-slate-500 sm:block tabular-nums">
                {completedSteps.length} of {TOTAL_STEPS} steps validated
              </p>

              {!isLastStep ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleNext()
                  }}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/25 sm:px-6"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Final Review
                </span>
              )}
            </div>
          </footer>
        </div>
      </div>
    </FormProvider>
  )
}
