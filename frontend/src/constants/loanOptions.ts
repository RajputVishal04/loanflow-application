export const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const

export const LOAN_PRODUCTS = [
  {
    type: 'personal',
    label: 'Personal Loan',
    tagline: 'Unsecured funds for travel, medical, or life milestones',
    rateRange: '10.49% – 15.99% p.a.',
    indicativeApr: 11.75,
    minAmount: 50_000,
    maxAmount: 4_000_000,
    defaultAmount: 500_000,
    stepAmount: 25_000,
    tenureOptions: [12, 24, 36, 48, 60],
    defaultTenure: 36,
    maxTenureMonths: 84,
  },
  {
    type: 'home',
    label: 'Home Loan',
    tagline: 'Long-tenure financing for purchase, build, or balance transfer',
    rateRange: '8.35% – 9.65% p.a.',
    indicativeApr: 8.65,
    minAmount: 500_000,
    maxAmount: 50_000_000,
    defaultAmount: 4_500_000,
    stepAmount: 100_000,
    tenureOptions: [60, 120, 180, 240, 300],
    defaultTenure: 240,
    maxTenureMonths: 360,
  },
  {
    type: 'business',
    label: 'Business Loan',
    tagline: 'Working capital, expansion, or equipment financing for MSMEs',
    rateRange: '11.25% – 18.00% p.a.',
    indicativeApr: 13.25,
    minAmount: 100_000,
    maxAmount: 20_000_000,
    defaultAmount: 2_000_000,
    stepAmount: 50_000,
    tenureOptions: [12, 24, 36, 48, 60],
    defaultTenure: 48,
    maxTenureMonths: 120,
  },
] as const

export const MARITAL_STATUS_OPTIONS = [
  { value: 'single', label: 'Single' },
  { value: 'married', label: 'Married' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed', label: 'Widowed' },
] as const

export const RESIDENCE_TYPE_OPTIONS = [
  { value: 'owned', label: 'Owned (Self / Family)' },
  { value: 'rented', label: 'Rented' },
  { value: 'company_provided', label: 'Company Provided' },
  { value: 'paying_guest', label: 'Paying Guest / Hostel' },
] as const

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'salaried', label: 'Salaried', description: 'Regular monthly payroll' },
  {
    value: 'self_employed_professional',
    label: 'Self-Employed Professional',
    description: 'Doctor, CA, Architect, Consultant',
  },
  {
    value: 'self_employed_business',
    label: 'Self-Employed Business',
    description: 'Proprietor, Partner, Director',
  },
] as const

export const LOAN_PURPOSE_OPTIONS = [
  { value: 'medical', label: 'Medical Emergency' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'travel', label: 'Travel' },
  { value: 'debt_consolidation', label: 'Debt Consolidation' },
  { value: 'education', label: 'Education' },
] as const

export const EMPLOYMENT_CATEGORY_OPTIONS = [
  { value: 'private', label: 'Private Sector' },
  { value: 'government', label: 'Public Sector / Government' },
  { value: 'mnc', label: 'Multinational Corporation (MNC)' },
  { value: 'startup', label: 'Startup / Tech Company' },
  { value: 'self_employed', label: 'Self-Employed / Freelance' },
] as const

export const PROPERTY_TYPE_OPTIONS = [
  { value: 'ready_to_move', label: 'Ready to Move' },
  { value: 'under_construction', label: 'Under Construction' },
  { value: 'plot', label: 'Plot' },
] as const

export const BUSINESS_ENTITY_OPTIONS = [
  { value: 'proprietorship', label: 'Proprietorship' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'pvt_ltd', label: 'Private Limited (Pvt Ltd)' },
  { value: 'llp', label: 'Limited Liability Partnership (LLP)' },
] as const

export interface RequiredDocumentSlot {
  slotId: string
  category: 'identity' | 'address' | 'income' | 'business' | 'property'
  label: string
  description: string
  required: boolean
  acceptedFormats: string
}

export function getRequiredDocumentsForLoanType(
  loanType: 'personal' | 'home' | 'business',
): readonly RequiredDocumentSlot[] {
  const common: RequiredDocumentSlot[] = [
    {
      slotId: 'pan_card',
      category: 'identity',
      label: 'PAN Card',
      description: 'Clear front photo or e-PAN PDF showing name, DOB, and PAN number.',
      required: true,
      acceptedFormats: 'JPG, PNG, WebP, or PDF',
    },
    {
      slotId: 'identity_proof',
      category: 'address',
      label: 'Identity Proof (Aadhaar / Passport / Voter ID)',
      description: 'Valid government-issued ID confirming your identity and current address.',
      required: true,
      acceptedFormats: 'JPG, PNG, WebP, or PDF',
    },
  ]

  if (loanType === 'home') {
    return [
      ...common,
      {
        slotId: 'income_proof',
        category: 'income',
        label: 'Income Proof / Bank Statement (6 Months)',
        description:
          'Last 3 months salary slips or latest 6 months bank statement showing home loan eligibility.',
        required: true,
        acceptedFormats: 'JPG, PNG, WebP, or PDF',
      },
      {
        slotId: 'property_docs',
        category: 'property',
        label: 'Property Allotment / Sale Agreement',
        description: 'Optional draft agreement, allotment letter, or builder cost sheet.',
        required: false,
        acceptedFormats: 'JPG, PNG, WebP, or PDF',
      },
    ]
  }

  if (loanType === 'business') {
    return [
      ...common,
      {
        slotId: 'income_proof',
        category: 'business',
        label: 'Business Bank Statement / ITR (12 Months)',
        description:
          'Primary current account statement (last 12 months) or latest 2 years audited ITR.',
        required: true,
        acceptedFormats: 'JPG, PNG, WebP, or PDF',
      },
      {
        slotId: 'gst_certificate',
        category: 'business',
        label: 'GST Registration Certificate',
        description: 'Optional proof of active GST registration and business legal name.',
        required: false,
        acceptedFormats: 'JPG, PNG, WebP, or PDF',
      },
    ]
  }

  return [
    ...common,
    {
      slotId: 'income_proof',
      category: 'income',
      label: 'Income Proof / Salary Bank Statement (3 Months)',
      description: 'Latest 3 months salary slips or salary-credit bank statement.',
      required: true,
      acceptedFormats: 'JPG, PNG, WebP, or PDF',
    },
  ]
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function calculateIndicativeEmi(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number,
): number {
  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(tenureMonths) ||
    principal <= 0 ||
    tenureMonths <= 0
  ) {
    return 0
  }
  const monthlyRate = annualRatePercent / 12 / 100
  if (monthlyRate === 0) return Math.round(principal / tenureMonths)
  const factor = Math.pow(1 + monthlyRate, tenureMonths)
  return Math.round((principal * monthlyRate * factor) / (factor - 1))
}
