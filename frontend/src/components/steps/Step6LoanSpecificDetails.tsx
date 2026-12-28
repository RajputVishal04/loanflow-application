import {
  AlertTriangle,
  Briefcase,
  Building2,
  Home,
  IndianRupee,
  MapPin,
  Percent,
  UserRound,
} from 'lucide-react'
import { useFormContext, type FieldErrors } from 'react-hook-form'

import {
  BUSINESS_ENTITY_OPTIONS,
  EMPLOYMENT_CATEGORY_OPTIONS,
  formatINR,
  LOAN_PRODUCTS,
  LOAN_PURPOSE_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
} from '../../constants/loanOptions'
import type { LoanApplicationFormValues } from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { SelectInput } from '../ui/SelectInput'
import { TextInput } from '../ui/TextInput'

type PersonalBranchValues = Extract<LoanApplicationFormValues, { loanType: 'personal' }>
type HomeBranchValues = Extract<LoanApplicationFormValues, { loanType: 'home' }>
type BusinessBranchValues = Extract<LoanApplicationFormValues, { loanType: 'business' }>

const BRANCH_META = {
  personal: {
    icon: UserRound,
    badge: 'Personal Loan Details',
    subtitle: 'Tell us how you plan to use the funds and share your current employer details.',
  },
  home: {
    icon: Home,
    badge: 'Home Loan Property Details',
    subtitle: 'Provide property valuation and seller information to calculate your Loan-to-Value (LTV) ratio.',
  },
  business: {
    icon: Briefcase,
    badge: 'Business Loan Profile',
    subtitle: 'Share your registered business entity, GSTIN, operating history, and annual turnover.',
  },
} as const

function PersonalLoanFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()
  const branchErrors = errors as FieldErrors<PersonalBranchValues>

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField
        id="loanPurpose"
        label="Loan purpose"
        required
        error={branchErrors.loanPurpose?.message}
        hint="Primary intended use for the loan amount."
      >
        <SelectInput
          id="loanPurpose"
          hasError={Boolean(branchErrors.loanPurpose)}
          defaultValue=""
          {...register('loanPurpose')}
        >
          <option value="" disabled>
            Select a purpose
          </option>
          {LOAN_PURPOSE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        id="employmentCategory"
        label="Employment category"
        required
        error={branchErrors.employmentCategory?.message}
        hint="Type of organization you currently work with."
      >
        <SelectInput
          id="employmentCategory"
          hasError={Boolean(branchErrors.employmentCategory)}
          defaultValue=""
          {...register('employmentCategory')}
        >
          <option value="" disabled>
            Select a category
          </option>
          {EMPLOYMENT_CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <div className="sm:col-span-2">
        <FormField
          id="employerName"
          label="Employer name"
          required
          error={branchErrors.employerName?.message}
          hint="Registered legal name as shown on your salary slip or offer letter."
        >
          <TextInput
            id="employerName"
            type="text"
            placeholder="e.g. Infosys Limited"
            leadingAddon={<Building2 className="h-4 w-4" aria-hidden="true" />}
            hasError={Boolean(branchErrors.employerName)}
            {...register('employerName')}
          />
        </FormField>
      </div>
    </div>
  )
}

function HomeLoanFields() {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()
  const branchErrors = errors as FieldErrors<HomeBranchValues>

  const requestedAmount = watch('requestedAmount')
  const propertyValue = watch('propertyValue')
  const downPayment = watch('downPayment')

  const safeRequested = Number.isFinite(requestedAmount) && requestedAmount > 0 ? requestedAmount : 0
  const safePropValue = Number.isFinite(propertyValue) && propertyValue > 0 ? propertyValue : 0
  const safeDownPayment = Number.isFinite(downPayment) && downPayment >= 0 ? downPayment : 0

  const ltvPercent = safePropValue > 0 ? (safeRequested / safePropValue) * 100 : 0
  const clampedLtvBar = Math.min(Math.max(ltvPercent, 0), 100)
  const netFundingGap = safePropValue > 0 ? Math.max(safePropValue - safeDownPayment, 0) : 0

  const ltvTone =
    safePropValue === 0
      ? { label: 'Enter property value', bar: 'bg-slate-300', text: 'text-slate-500' }
      : ltvPercent <= 75
        ? { label: 'Excellent LTV (preferential rates)', bar: 'bg-emerald-500', text: 'text-emerald-700' }
        : ltvPercent <= 80
          ? { label: 'Standard LTV (RBI guideline)', bar: 'bg-blue-600', text: 'text-blue-700' }
          : ltvPercent <= 90
            ? { label: 'High LTV (eligible for ≤₹30L loans)', bar: 'bg-amber-500', text: 'text-amber-700' }
            : { label: 'Exceeds standard LTV limit', bar: 'bg-rose-500', text: 'text-rose-700' }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="propertyType"
          label="Property type"
          required
          error={branchErrors.propertyType?.message}
        >
          <SelectInput
            id="propertyType"
            hasError={Boolean(branchErrors.propertyType)}
            defaultValue=""
            {...register('propertyType')}
          >
            <option value="" disabled>
              Select property type
            </option>
            {PROPERTY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField
          id="propertyCity"
          label="Property city"
          required
          error={branchErrors.propertyCity?.message}
        >
          <TextInput
            id="propertyCity"
            type="text"
            placeholder="e.g. Bengaluru"
            leadingAddon={<MapPin className="h-4 w-4" aria-hidden="true" />}
            hasError={Boolean(branchErrors.propertyCity)}
            {...register('propertyCity')}
          />
        </FormField>

        <FormField
          id="propertyValue"
          label="Property value (₹)"
          required
          error={branchErrors.propertyValue?.message}
          hint="Total agreement or market valuation of the property."
        >
          <TextInput
            id="propertyValue"
            type="number"
            min={0}
            step={50_000}
            placeholder="e.g. 6000000"
            leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
            className="tabular-nums font-semibold"
            hasError={Boolean(branchErrors.propertyValue)}
            {...register('propertyValue', { valueAsNumber: true })}
          />
        </FormField>

        <FormField
          id="downPayment"
          label="Down payment (₹)"
          required
          error={branchErrors.downPayment?.message}
          hint="Upfront own-contribution toward the property purchase."
        >
          <TextInput
            id="downPayment"
            type="number"
            min={0}
            step={25_000}
            placeholder="e.g. 1500000"
            leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
            className="tabular-nums font-semibold"
            hasError={Boolean(branchErrors.downPayment)}
            {...register('downPayment', { valueAsNumber: true })}
          />
        </FormField>

        <div className="sm:col-span-2">
          <FormField
            id="builderName"
            label="Builder / Seller name"
            required
            error={branchErrors.builderName?.message}
            hint="Developer firm name or registered individual seller name."
          >
            <TextInput
              id="builderName"
              type="text"
              placeholder="e.g. Prestige Estates Projects Ltd"
              leadingAddon={<Building2 className="h-4 w-4" aria-hidden="true" />}
              hasError={Boolean(branchErrors.builderName)}
              {...register('builderName')}
            />
          </FormField>
        </div>
      </div>

      {/* Live LTV % Calculation Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200">
              <Percent className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Live Loan-to-Value (LTV) Ratio
              </p>
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                Requested <strong className="text-slate-900">{formatINR(safeRequested)}</strong>{' '}
                ÷ Property <strong className="text-slate-900">{formatINR(safePropValue)}</strong>
                {safePropValue > 0 && (
                  <span className="ml-2 text-slate-500">
                    (Balance after down payment: {formatINR(netFundingGap)})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="font-display text-2xl font-bold tabular-nums text-slate-900">
              {safePropValue > 0 ? `${ltvPercent.toFixed(1)}%` : '—'}
            </p>
            <p className={`text-xs font-semibold ${ltvTone.text}`}>{ltvTone.label}</p>
          </div>
        </div>

        <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-300 ${ltvTone.bar}`}
            style={{ width: `${clampedLtvBar}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] font-medium text-slate-400 tabular-nums">
          <span>0%</span>
          <span>75%</span>
          <span>80%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  )
}

function BusinessLoanFields() {
  const {
    register,
    setValue,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()
  const branchErrors = errors as FieldErrors<BusinessBranchValues>

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <FormField
          id="businessName"
          label="Business legal name"
          required
          error={branchErrors.businessName?.message}
          hint="Registered legal name matching your GST certificate or incorporation deed."
        >
          <TextInput
            id="businessName"
            type="text"
            placeholder="e.g. Horizon Precision Engineering Pvt Ltd"
            leadingAddon={<Building2 className="h-4 w-4" aria-hidden="true" />}
            hasError={Boolean(branchErrors.businessName)}
            {...register('businessName')}
          />
        </FormField>
      </div>

      <FormField
        id="businessEntityType"
        label="Business entity type"
        required
        error={branchErrors.businessEntityType?.message}
      >
        <SelectInput
          id="businessEntityType"
          hasError={Boolean(branchErrors.businessEntityType)}
          defaultValue=""
          {...register('businessEntityType')}
        >
          <option value="" disabled>
            Select entity type
          </option>
          {BUSINESS_ENTITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        id="gstin"
        label="GSTIN"
        required
        error={branchErrors.gstin?.message}
        hint="15-character format, e.g. 27AAPFU0939F1ZV."
      >
        <TextInput
          id="gstin"
          type="text"
          maxLength={15}
          placeholder="27AAPFU0939F1ZV"
          monospace
          className="uppercase"
          hasError={Boolean(branchErrors.gstin)}
          {...register('gstin', {
            onChange: (event) => {
              const upper = String(event.target.value).toUpperCase().replace(/[^0-9A-Z]/g, '')
              setValue('gstin', upper, { shouldDirty: true, shouldValidate: false })
            },
          })}
        />
      </FormField>

      <FormField
        id="businessVintageYears"
        label="Business vintage (years)"
        required
        error={branchErrors.businessVintageYears?.message}
        hint="Completed years since business incorporation or registration."
      >
        <TextInput
          id="businessVintageYears"
          type="number"
          min={0}
          max={100}
          step={0.5}
          placeholder="e.g. 4"
          trailingAddon={<span>years</span>}
          className="pr-16 tabular-nums font-semibold"
          hasError={Boolean(branchErrors.businessVintageYears)}
          {...register('businessVintageYears', { valueAsNumber: true })}
        />
      </FormField>

      <FormField
        id="annualTurnover"
        label="Annual turnover (₹)"
        required
        error={branchErrors.annualTurnover?.message}
        hint="Gross annual revenue for the most recent financial year."
      >
        <TextInput
          id="annualTurnover"
          type="number"
          min={0}
          step={100_000}
          placeholder="e.g. 12000000"
          leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
          className="tabular-nums font-semibold"
          hasError={Boolean(branchErrors.annualTurnover)}
          {...register('annualTurnover', { valueAsNumber: true })}
        />
      </FormField>
    </div>
  )
}

export function Step6LoanSpecificDetails() {
  const { watch } = useFormContext<LoanApplicationFormValues>()
  const loanType = watch('loanType')
  const requestedAmount = watch('requestedAmount')
  const monthlyIncome = watch('monthlyIncome')
  const propertyValue = watch('propertyValue')
  const downPayment = watch('downPayment')
  const annualTurnover = watch('annualTurnover')

  const meta = BRANCH_META[loanType]
  const Icon = meta.icon
  const activeProduct = LOAN_PRODUCTS.find((item) => item.type === loanType)

  const crossStepWarnings: string[] = []
  if (
    loanType === 'personal' &&
    Number.isFinite(monthlyIncome) &&
    monthlyIncome > 0 &&
    Number.isFinite(requestedAmount) &&
    requestedAmount > monthlyIncome * 24
  ) {
    crossStepWarnings.push(
      `Requested amount (${formatINR(requestedAmount)}) exceeds 24× your monthly income (max ${formatINR(Math.floor(monthlyIncome * 24))}). Adjust Step 1 (Loan Selection) or Step 5 (Income).`,
    )
  }
  if (loanType === 'home' && Number.isFinite(propertyValue) && propertyValue > 0) {
    const maxLoan = Math.floor(propertyValue * 0.8)
    const minDown = Math.ceil(propertyValue * 0.2)
    if (Number.isFinite(requestedAmount) && requestedAmount > maxLoan) {
      crossStepWarnings.push(
        `LTV exceeds 80%: requested ${formatINR(requestedAmount)} is above the max ${formatINR(maxLoan)} for this property value. Adjust Step 1 or increase property value below.`,
      )
    }
    if (Number.isFinite(downPayment) && downPayment < minDown) {
      crossStepWarnings.push(
        `Down payment must be at least 20% of property value (minimum ${formatINR(minDown)}).`,
      )
    }
  }
  if (
    loanType === 'business' &&
    Number.isFinite(annualTurnover) &&
    annualTurnover > 0 &&
    Number.isFinite(requestedAmount) &&
    requestedAmount > annualTurnover * 0.5
  ) {
    crossStepWarnings.push(
      `Requested amount (${formatINR(requestedAmount)}) exceeds 50% of annual turnover (max ${formatINR(Math.floor(annualTurnover * 0.5))}). Adjust Step 1 or update turnover below.`,
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/70 bg-blue-50/50 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">{meta.badge}</p>
            <p className="text-xs text-slate-600">{meta.subtitle}</p>
          </div>
        </div>
        {activeProduct && (
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200/80">
            {activeProduct.label}
          </span>
        )}
      </div>

      {crossStepWarnings.length > 0 && (
        <div
          role="alert"
          className="space-y-1.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-900"
        >
          <p className="flex items-center gap-1.5 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            Cross-Step Policy Warning
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {crossStepWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {loanType === 'personal' && <PersonalLoanFields />}
      {loanType === 'home' && <HomeLoanFields />}
      {loanType === 'business' && <BusinessLoanFields />}
    </div>
  )
}
