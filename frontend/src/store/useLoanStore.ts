import { create } from 'zustand'

import { TOTAL_STEPS } from '../config/steps'
import type { ApplicationStatus } from '../lib/api'

export const DRAFT_ID_STORAGE_KEY = 'loanflow_draft_id'
export const DRAFT_DATA_STORAGE_KEY = 'loanflow_draft_data'

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getOrCreateDraftId(): string {
  if (typeof window === 'undefined') return generateUuid()
  try {
    const existing = window.localStorage.getItem(DRAFT_ID_STORAGE_KEY)
    if (existing && isValidUuid(existing)) return existing
    const fresh = generateUuid()
    window.localStorage.setItem(DRAFT_ID_STORAGE_KEY, fresh)
    return fresh
  } catch {
    return generateUuid()
  }
}

export function createNewDraftId(): string {
  const fresh = generateUuid()
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRAFT_ID_STORAGE_KEY, fresh)
      window.localStorage.removeItem(DRAFT_DATA_STORAGE_KEY)
    } catch {
      // Ignore storage failures
    }
  }
  return fresh
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export interface LoanStoreState {
  currentStep: number
  completedSteps: number[]
  draftId: string
  applicationStatus: ApplicationStatus
  saveStatus: SaveStatus
  lastSavedAt: string | null

  setCurrentStep: (stepIndex: number) => void
  markStepCompleted: (stepIndex: number) => void
  setCompletedSteps: (steps: number[]) => void
  canNavigateToStep: (targetStepIndex: number) => boolean
  goToNextStep: () => void
  goToPreviousStep: () => void
  setSaveStatus: (status: SaveStatus, savedAt?: string | null) => void
  setApplicationStatus: (status: ApplicationStatus) => void
  touchSavedAt: () => void
  resetProgress: () => void
}

export const useLoanStore = create<LoanStoreState>((set, get) => ({
  currentStep: 0,
  completedSteps: [],
  draftId: getOrCreateDraftId(),
  applicationStatus: 'DRAFT',
  saveStatus: 'idle',
  lastSavedAt: null,

  setCurrentStep: (stepIndex) => {
    const clamped = Math.max(0, Math.min(stepIndex, TOTAL_STEPS - 1))
    set({ currentStep: clamped })
  },

  markStepCompleted: (stepIndex) => {
    set((state) => {
      if (state.completedSteps.includes(stepIndex)) {
        return { lastSavedAt: new Date().toISOString() }
      }
      return {
        completedSteps: [...state.completedSteps, stepIndex].sort((a, b) => a - b),
        lastSavedAt: new Date().toISOString(),
      }
    })
  },

  setCompletedSteps: (steps) => {
    const unique = Array.from(new Set(steps.filter((s) => s >= 0 && s < TOTAL_STEPS))).sort(
      (a, b) => a - b,
    )
    set({ completedSteps: unique })
  },

  canNavigateToStep: (targetStepIndex) => {
    const { currentStep, completedSteps } = get()
    if (targetStepIndex < 0 || targetStepIndex >= TOTAL_STEPS) return false
    if (targetStepIndex === currentStep) return true
    if (targetStepIndex < currentStep) return true
    if (completedSteps.includes(targetStepIndex)) return true

    for (let i = 0; i < targetStepIndex; i += 1) {
      if (!completedSteps.includes(i)) return false
    }
    return true
  },

  goToNextStep: () => {
    set((state) => {
      const completed = state.completedSteps.includes(state.currentStep)
        ? state.completedSteps
        : [...state.completedSteps, state.currentStep].sort((a, b) => a - b)

      return {
        completedSteps: completed,
        currentStep: Math.min(state.currentStep + 1, TOTAL_STEPS - 1),
        lastSavedAt: new Date().toISOString(),
      }
    })
  },

  goToPreviousStep: () => {
    set((state) => ({
      currentStep: Math.max(state.currentStep - 1, 0),
    }))
  },

  setSaveStatus: (saveStatus, savedAt) =>
    set((state) => ({
      saveStatus,
      lastSavedAt: savedAt === undefined ? state.lastSavedAt : savedAt,
    })),

  setApplicationStatus: (applicationStatus) => set({ applicationStatus }),

  touchSavedAt: () => set({ lastSavedAt: new Date().toISOString() }),

  resetProgress: () =>
    set({
      currentStep: 0,
      completedSteps: [],
      draftId: createNewDraftId(),
      applicationStatus: 'DRAFT',
      saveStatus: 'idle',
      lastSavedAt: null,
    }),
}))
