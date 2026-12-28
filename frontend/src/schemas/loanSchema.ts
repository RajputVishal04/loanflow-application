import { z } from 'zod'

import { LOAN_PRODUCTS } from '../constants/loanOptions'

/**
 * Indian regulatory & contact format regexes.
 */
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
export const AADHAAR_REGEX = /^\d{12}$/
export const PINCODE_REGEX = /^\d{6}$/
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/

export const loanTypeSchema = z.enum(['personal', 'home', 'business'], {
  error: 'Select a loan type to continue',
})

export type LoanType = z.infer<typeof loanTypeSchema>

export const maritalStatusSchema = z.enum(
  ['single', 'married', 'divorced', 'widowed'],
  { error: 'Select your marital status' },
)

export const residenceTypeSchema = z.enum(
  ['owned', 'rented', 'company_provided', 'paying_guest'],
  { error: 'Select your residence type' },
)

export const employmentTypeSchema = z.enum(
  ['salaried', 'self_employed_professional', 'self_employed_business'],
  { error: 'Select your employment type' },
)

export const propertyTypeSchema = z.enum(
  ['ready_to_move', 'under_construction', 'plot'],
  { error: 'Select a property type' },
)

export const personalLoanPurposeSchema = z.enum(
  ['medical', 'wedding', 'travel', 'debt_consolidation', 'education'],
  { error: 'Select a loan purpose' },
)

export const employmentCategorySchema = z.enum(
  ['private', 'government', 'mnc', 'startup', 'self_employed'],
  { error: 'Select an employment category' },
)

export const businessEntityTypeSchema = z.enum(
  ['proprietorship', 'partnership', 'pvt_ltd', 'llp'],
  { error: 'Select a business entity type' },
)

/**
 * Step 7 document upload metadata & compression telemetry.
 */
export const documentItemSchema = z.object({
  id: z.string(),
  slotId: z.string(),
  category: z.enum(['identity', 'address', 'income', 'business', 'property']),
  label: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().nonnegative(),
  originalSizeBytes: z.number().nonnegative(),
  compressedSizeBytes: z.number().nonnegative().optional(),
  compressionRatioPercent: z.number().optional(),
  previewDataUrl: z.string().optional(),
  isCompressed: z.boolean().optional(),
  uploadedAt: z.string(),
})

export type DocumentItem = z.infer<typeof documentItemSchema>

/**
 * Step 6: Loan-specific conditional schemas composed via z.discriminatedUnion("loanType", [...]).
 */
export const personalLoanSpecificSchema = z.object({
  loanType: z.literal('personal'),
  loanPurpose: personalLoanPurposeSchema,
  employerName: z
    .string({ error: 'Enter your current employer name' })
    .trim()
    .min(2, 'Enter your current employer name')
    .max(120, 'Keep the employer name under 120 characters'),
  employmentCategory: employmentCategorySchema,
})

export const homeLoanSpecificSchema = z.object({
  loanType: z.literal('home'),
  propertyType: propertyTypeSchema,
  propertyValue: z
    .number({ error: 'Enter a valid property value' })
    .finite('Enter a valid property value')
    .positive('Property value must be greater than zero'),
  downPayment: z
    .number({ error: 'Enter a valid down payment amount' })
    .finite('Enter a valid down payment amount')
    .nonnegative('Down payment cannot be negative'),
  builderName: z
    .string({ error: 'Enter the builder or seller name' })
    .trim()
    .min(2, 'Enter the builder or seller name')
    .max(120, 'Keep the builder name under 120 characters'),
  propertyCity: z
    .string({ error: 'Enter the property city' })
    .trim()
    .min(2, 'Enter the property city')
    .max(80, 'City name must be under 80 characters'),
})

export const businessLoanSpecificSchema = z.object({
  loanType: z.literal('business'),
  businessName: z
    .string({ error: 'Enter your business legal name' })
    .trim()
    .min(2, 'Enter your business legal name')
    .max(140, 'Keep the business name under 140 characters'),
  gstin: z
    .string({ error: 'Enter your 15-character GSTIN' })
    .trim()
    .toUpperCase()
    .regex(
      GSTIN_REGEX,
      'Enter a valid 15-character GSTIN (e.g. 27AAPFU0939F1ZV)',
    ),
  businessVintageYears: z
    .number({ error: 'Enter valid years in business' })
    .finite('Enter valid years in business')
    .min(0, 'Business vintage cannot be negative')
    .max(100, 'Enter a realistic vintage in years'),
  annualTurnover: z
    .number({ error: 'Enter a valid annual turnover' })
    .finite('Enter a valid annual turnover')
    .positive('Annual turnover must be greater than zero'),
  businessEntityType: businessEntityTypeSchema,
})

export const loanSpecificSchema = z.discriminatedUnion('loanType', [
  personalLoanSpecificSchema,
  homeLoanSpecificSchema,
  businessLoanSpecificSchema,
])

function isValidApplicantAge(dateStr: string): boolean {
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return false
  const today = new Date()
  let age = today.getFullYear() - parsed.getFullYear()
  const monthDiff = today.getMonth() - parsed.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1
  }
  return age >= 18 && age <= 75
}

/**
 * Shared fields spanning Steps 1–5, Step 7, and Step 8.
 */
export const baseLoanApplicationSchema = z.object({
  // Step 1 — Loan Selection (loanType lives on the discriminated union below)
  requestedAmount: z
    .number({ error: 'Enter a valid loan amount' })
    .finite('Enter a valid loan amount')
    .positive('Loan amount must be greater than zero'),
  tenureMonths: z
    .number({ error: 'Enter a valid loan tenure in months' })
    .int('Tenure must be a whole number of months')
    .min(6, 'Minimum tenure is 6 months')
    .max(360, 'Maximum tenure is 360 months'),

  // Step 2 — Personal Details
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter your full name as shown on PAN')
    .max(100, 'Name must be under 100 characters'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .pipe(z.email({ error: 'Enter a valid email address' })),
  phone: z
    .string()
    .trim()
    .regex(
      INDIAN_MOBILE_REGEX,
      'Enter a valid 10-digit Indian mobile number starting with 6–9',
    ),
  dob: z
    .string()
    .trim()
    .min(1, 'Date of birth is required')
    .refine(isValidApplicantAge, 'Applicant must be between 18 and 75 years old'),
  maritalStatus: maritalStatusSchema,

  // Step 3 — KYC Verification
  panNumber: z
    .string()
    .trim()
    .regex(PAN_REGEX, 'Enter a valid 10-character PAN (e.g. ABCDE1234F)'),
  aadhaarNumber: z
    .string()
    .trim()
    .regex(AADHAAR_REGEX, 'Enter a valid 12-digit numeric Aadhaar number'),
  panVerified: z.boolean().refine((val) => val === true, {
    message: 'Verify your PAN number before continuing',
  }),
  aadhaarVerified: z.boolean().refine((val) => val === true, {
    message: 'Verify your Aadhaar number before continuing',
  }),

  // Step 4 — Address Details
  addressLine1: z
    .string()
    .trim()
    .min(5, 'Enter your flat/house number and street address')
    .max(160, 'Address line 1 must be under 160 characters'),
  addressLine2: z
    .string()
    .trim()
    .max(160, 'Address line 2 must be under 160 characters'),
  city: z
    .string()
    .trim()
    .min(2, 'Enter your city or town')
    .max(80, 'City name must be under 80 characters'),
  state: z.string().trim().min(1, 'Select your state or union territory'),
  pincode: z
    .string()
    .trim()
    .regex(PINCODE_REGEX, 'Enter a valid 6-digit Indian PIN code'),
  residenceType: residenceTypeSchema,

  // Step 5 — Employment & Income
  employmentType: employmentTypeSchema,
  monthlyIncome: z
    .number({ error: 'Enter your monthly net income' })
    .finite('Enter a valid monthly income')
    .min(10_000, 'Monthly income must be at least ₹10,000')
    .max(100_000_000, 'Enter a realistic monthly income'),
  existingEmi: z
    .number({ error: 'Enter 0 if you have no existing EMIs' })
    .finite('Enter a valid EMI amount')
    .min(0, 'Existing EMI cannot be negative')
    .max(50_000_000, 'Enter a realistic existing EMI amount'),
  workExperienceYears: z
    .number({ error: 'Enter your total work or business experience' })
    .finite('Enter a valid number of years')
    .min(0, 'Experience cannot be negative')
    .max(60, 'Experience cannot exceed 60 years'),

  // Step 7 — Document Upload (placeholder scaffold for Part 4)
  documents: z.array(documentItemSchema),

  // Step 8 — E-Signature (placeholder scaffold for Part 4)
  signatureDataUrl: z.string(),
  termsAccepted: z.boolean(),
})

/**
 * Master Zod schema combining shared application fields with the discriminated
 * union on `loanType` and cross-field rules.
 */
export const loanSchema = baseLoanApplicationSchema
  .and(loanSpecificSchema)
  .superRefine((data, ctx) => {
    const product = LOAN_PRODUCTS.find((item) => item.type === data.loanType)
    if (product) {
      if (
        Number.isFinite(data.requestedAmount) &&
        data.requestedAmount < product.minAmount
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['requestedAmount'],
          message: `Minimum for ${product.label} is ₹${product.minAmount.toLocaleString('en-IN')}`,
        })
      }
      if (
        Number.isFinite(data.requestedAmount) &&
        data.requestedAmount > product.maxAmount
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['requestedAmount'],
          message: `Maximum for ${product.label} is ₹${product.maxAmount.toLocaleString('en-IN')}`,
        })
      }
      if (
        Number.isFinite(data.tenureMonths) &&
        data.tenureMonths > product.maxTenureMonths
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['tenureMonths'],
          message: `Maximum tenure for ${product.label} is ${product.maxTenureMonths} months`,
        })
      }
    }

    // Global rule: existing EMIs cannot exceed 60% of monthly income.
    if (
      Number.isFinite(data.monthlyIncome) &&
      Number.isFinite(data.existingEmi) &&
      data.monthlyIncome > 0 &&
      data.existingEmi > data.monthlyIncome * 0.6
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['existingEmi'],
        message: `Existing EMIs cannot exceed 60% of monthly income (max ₹${Math.floor(data.monthlyIncome * 0.6).toLocaleString('en-IN')})`,
      })
    }

    // Cross-step rule: Personal Loan requestedAmount <= 24 * monthlyIncome
    if (
      data.loanType === 'personal' &&
      Number.isFinite(data.monthlyIncome) &&
      data.monthlyIncome > 0 &&
      Number.isFinite(data.requestedAmount) &&
      data.requestedAmount > data.monthlyIncome * 24
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['requestedAmount'],
        message: `Personal Loan amount cannot exceed 24× monthly income (max ₹${Math.floor(data.monthlyIncome * 24).toLocaleString('en-IN')}). Adjust Step 1 or Step 5.`,
      })
    }

    // Cross-step rules: Home Loan LTV <= 80% & downPayment >= 20% of propertyValue
    if (
      data.loanType === 'home' &&
      Number.isFinite(data.propertyValue) &&
      data.propertyValue > 0
    ) {
      const maxLoanByLtv = Math.floor(data.propertyValue * 0.8)
      const minDownPayment = Math.ceil(data.propertyValue * 0.2)

      if (Number.isFinite(data.requestedAmount) && data.requestedAmount > maxLoanByLtv) {
        ctx.addIssue({
          code: 'custom',
          path: ['requestedAmount'],
          message: `Home Loan amount cannot exceed 80% of property value (max ₹${maxLoanByLtv.toLocaleString('en-IN')}). Adjust Step 1 or Step 6.`,
        })
      }

      if (Number.isFinite(data.downPayment) && data.downPayment > data.propertyValue) {
        ctx.addIssue({
          code: 'custom',
          path: ['downPayment'],
          message: 'Down payment cannot exceed the total property value',
        })
      } else if (Number.isFinite(data.downPayment) && data.downPayment < minDownPayment) {
        ctx.addIssue({
          code: 'custom',
          path: ['downPayment'],
          message: `Down payment must be at least 20% of property value (min ₹${minDownPayment.toLocaleString('en-IN')}).`,
        })
      }
    }

    // Cross-step rule: Business Loan requestedAmount <= 0.5 * annualTurnover
    if (
      data.loanType === 'business' &&
      Number.isFinite(data.annualTurnover) &&
      data.annualTurnover > 0 &&
      Number.isFinite(data.requestedAmount) &&
      data.requestedAmount > data.annualTurnover * 0.5
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['requestedAmount'],
        message: `Business Loan amount cannot exceed 50% of annual turnover (max ₹${Math.floor(data.annualTurnover * 0.5).toLocaleString('en-IN')}). Adjust Step 1 or Step 6.`,
      })
    }
  })

export type LoanApplicationFormValues = z.infer<typeof loanSchema>

export type LoanFormFieldName =
  | 'loanType'
  | 'requestedAmount'
  | 'tenureMonths'
  | 'fullName'
  | 'email'
  | 'phone'
  | 'dob'
  | 'maritalStatus'
  | 'panNumber'
  | 'aadhaarNumber'
  | 'panVerified'
  | 'aadhaarVerified'
  | 'addressLine1'
  | 'addressLine2'
  | 'city'
  | 'state'
  | 'pincode'
  | 'residenceType'
  | 'employmentType'
  | 'monthlyIncome'
  | 'existingEmi'
  | 'workExperienceYears'
  | 'loanPurpose'
  | 'employerName'
  | 'employmentCategory'
  | 'propertyType'
  | 'propertyValue'
  | 'downPayment'
  | 'builderName'
  | 'propertyCity'
  | 'businessName'
  | 'gstin'
  | 'businessVintageYears'
  | 'annualTurnover'
  | 'businessEntityType'
  | 'documents'
  | 'signatureDataUrl'
  | 'termsAccepted'

export const LOAN_SPECIFIC_FIELDS_BY_TYPE: Record<LoanType, readonly LoanFormFieldName[]> = {
  personal: ['loanPurpose', 'employerName', 'employmentCategory'],
  home: ['propertyType', 'propertyValue', 'downPayment', 'builderName', 'propertyCity'],
  business: [
    'businessName',
    'gstin',
    'businessVintageYears',
    'annualTurnover',
    'businessEntityType',
  ],
}

export const ALL_LOAN_SPECIFIC_FIELDS: readonly LoanFormFieldName[] = [
  ...LOAN_SPECIFIC_FIELDS_BY_TYPE.personal,
  ...LOAN_SPECIFIC_FIELDS_BY_TYPE.home,
  ...LOAN_SPECIFIC_FIELDS_BY_TYPE.business,
]

/**
 * Maps each 0-based step index to the exact React Hook Form field names
 * validated by `form.trigger()` before advancing.
 */
export const STEP_FIELD_MAP: Record<number, readonly LoanFormFieldName[]> = {
  0: ['loanType', 'requestedAmount', 'tenureMonths'],
  1: ['fullName', 'email', 'phone', 'dob', 'maritalStatus'],
  2: ['panNumber', 'aadhaarNumber', 'panVerified', 'aadhaarVerified'],
  3: ['addressLine1', 'addressLine2', 'city', 'state', 'pincode', 'residenceType'],
  4: ['employmentType', 'monthlyIncome', 'existingEmi', 'workExperienceYears'],
  5: ['loanPurpose', 'employerName', 'employmentCategory'],
  6: ['documents'],
  7: ['signatureDataUrl', 'termsAccepted'],
  8: [],
}

/**
 * Helper returning the exact field names that `form.trigger()` should validate
 * for a given 0-based step index and active `loanType`.
 */
export function getStepValidationFields(
  stepIndex: number,
  loanType: LoanType = 'personal',
): LoanFormFieldName[] {
  if (stepIndex === 5) {
    return [...LOAN_SPECIFIC_FIELDS_BY_TYPE[loanType]]
  }
  return [...(STEP_FIELD_MAP[stepIndex] ?? [])]
}

export const defaultLoanValues: LoanApplicationFormValues = {
  loanType: 'personal',
  requestedAmount: 500_000,
  tenureMonths: 36,

  fullName: '',
  email: '',
  phone: '',
  dob: '',
  maritalStatus: 'single',

  panNumber: '',
  aadhaarNumber: '',
  panVerified: false,
  aadhaarVerified: false,

  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  pincode: '',
  residenceType: 'rented',

  employmentType: 'salaried',
  monthlyIncome: 75_000,
  existingEmi: 0,
  workExperienceYears: 3,

  loanPurpose: 'medical',
  employerName: '',
  employmentCategory: 'private',

  documents: [],

  signatureDataUrl: '',
  termsAccepted: false,
}
