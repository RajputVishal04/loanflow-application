import {
  getStepValidationFields,
  STEP_FIELD_MAP,
  type LoanFormFieldName,
  type LoanType,
} from '../schemas/loanSchema'

export interface LoanStepDefinition {
  id: string
  index: number
  title: string
  shortLabel: string
  description: string
  fields: readonly LoanFormFieldName[]
  status: 'active_part_1' | 'placeholder'
  plannedPart?: string
}

export const LOAN_STEPS: readonly LoanStepDefinition[] = [
  {
    id: 'loan-selection',
    index: 0,
    title: 'Loan Selection',
    shortLabel: 'Loan',
    description: 'Choose your loan product, desired amount, and repayment tenure.',
    fields: STEP_FIELD_MAP[0],
    status: 'active_part_1',
  },
  {
    id: 'personal-details',
    index: 1,
    title: 'Personal Details',
    shortLabel: 'Personal',
    description: 'Provide your legal identity and contact information.',
    fields: STEP_FIELD_MAP[1],
    status: 'active_part_1',
  },
  {
    id: 'kyc-verification',
    index: 2,
    title: 'KYC Verification',
    shortLabel: 'KYC',
    description: 'Enter your PAN and Aadhaar numbers for regulatory identity checks.',
    fields: STEP_FIELD_MAP[2],
    status: 'active_part_1',
  },
  {
    id: 'address-details',
    index: 3,
    title: 'Address Details',
    shortLabel: 'Address',
    description: 'Add your current residential address and occupancy type.',
    fields: STEP_FIELD_MAP[3],
    status: 'active_part_1',
  },
  {
    id: 'employment-income',
    index: 4,
    title: 'Employment & Income',
    shortLabel: 'Income',
    description: 'Share your income profile and existing monthly obligations.',
    fields: STEP_FIELD_MAP[4],
    status: 'active_part_1',
  },
  {
    id: 'loan-specific-details',
    index: 5,
    title: 'Loan-Specific Details',
    shortLabel: 'Specifics',
    description: 'Conditional requirements tailored to your selected loan type.',
    fields: STEP_FIELD_MAP[5],
    status: 'active_part_1',
  },
  {
    id: 'document-upload',
    index: 6,
    title: 'Document Upload',
    shortLabel: 'Documents',
    description: 'Upload identity, address, and income verification documents.',
    fields: STEP_FIELD_MAP[6],
    status: 'active_part_1',
  },
  {
    id: 'e-signature',
    index: 7,
    title: 'E-Signature',
    shortLabel: 'Sign',
    description: 'Review declarations and sign your loan application digitally.',
    fields: STEP_FIELD_MAP[7],
    status: 'active_part_1',
  },
  {
    id: 'review-pre-approval',
    index: 8,
    title: 'Review & Pre-Approval',
    shortLabel: 'Review',
    description: 'Inspect your full application summary and pre-approval estimate.',
    fields: STEP_FIELD_MAP[8],
    status: 'active_part_1',
  },
] as const

export const TOTAL_STEPS = LOAN_STEPS.length

export function getStepFields(stepIndex: number, loanType: LoanType): LoanFormFieldName[] {
  return getStepValidationFields(stepIndex, loanType)
}
