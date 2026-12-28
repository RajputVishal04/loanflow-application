import { Briefcase, Calculator, Home, IndianRupee, UserRound } from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  calculateIndicativeEmi,
  formatINR,
  LOAN_PRODUCTS,
} from '../../constants/loanOptions'
import {
  ALL_LOAN_SPECIFIC_FIELDS,
  type LoanApplicationFormValues,
  type LoanType,
} from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { TextInput } from '../ui/TextInput'

const LOAN_ICONS = {
  personal: UserRound,
  home: Home,
  business: Briefcase,
} as const

export function Step1LoanSelection() {
  const {
    register,
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()

  const loanType = watch('loanType')
  const requestedAmount = watch('requestedAmount')
  const tenureMonths = watch('tenureMonths')

  const activeProduct =
    LOAN_PRODUCTS.find((item) => item.type === loanType) ?? LOAN_PRODUCTS[0]

  const safeAmount = Number.isFinite(requestedAmount) ? requestedAmount : 0
  const safeTenure = Number.isFinite(tenureMonths) ? tenureMonths : 0
  const estimatedEmi = calculateIndicativeEmi(
    safeAmount,
    activeProduct.indicativeApr,
    safeTenure,
  )

  const handleSelectLoanType = (nextType: LoanType) => {
    if (nextType === loanType) return
    const product = LOAN_PRODUCTS.find((item) => item.type === nextType)
    setValue('loanType', nextType, { shouldDirty: true, shouldValidate: false })
    if (product) {
      setValue('requestedAmount', product.defaultAmount, {
        shouldDirty: true,
        shouldValidate: false,
      })
      setValue('tenureMonths', product.defaultTenure, {
        shouldDirty: true,
        shouldValidate: false,
      })
    }
    // Cleanly clear all loan-specific errors (plus Step 1 amount/tenure) so switching
    // between Personal, Home, and Business branches never leaves stale validation issues.
    clearErrors(['loanType', 'requestedAmount', 'tenureMonths', ...ALL_LOAN_SPECIFIC_FIELDS])
  }

  return (
    <div className="space-y-7">
      {/* Loan Type Cards */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-slate-800">
          Select loan product<span className="ml-0.5 text-rose-500">*</span>
        </legend>
        <div className="grid gap-3.5 sm:grid-cols-3">
          {LOAN_PRODUCTS.map((product) => {
            const Icon = LOAN_ICONS[product.type]
            const isSelected = loanType === product.type
            return (
              <button
                key={product.type}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectLoanType(product.type)}
                className={[
                  'flex h-full cursor-pointer flex-col rounded-2xl border p-4 text-left transition-all outline-none focus-visible:ring-4 focus-visible:ring-blue-600/20',
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 shadow-sm ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60',
                ].join(' ')}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={[
                      'flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600',
                    ].join(' ')}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span
                    className={[
                      'flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors',
                      isSelected ? 'border-blue-600 bg-blue-600' : 'border-slate-300',
                    ].join(' ')}
                  >
                    {isSelected && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="mt-3.5 font-display text-base font-bold text-slate-900">
                  {product.label}
                </p>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                  {product.tagline}
                </p>
                <p className="mt-3 border-t border-slate-200/70 pt-2.5 text-[11px] font-semibold text-blue-700 tabular-nums">
                  From {product.rateRange}
                </p>
              </button>
            )
          })}
        </div>
        {errors.loanType?.message && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {errors.loanType.message}
          </p>
        )}
      </fieldset>

      {/* Requested Amount */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5">
        <FormField
          id="requestedAmount"
          label="Requested loan amount"
          required
          error={errors.requestedAmount?.message}
          hint={`Eligible range for ${activeProduct.label}: ${formatINR(activeProduct.minAmount)} – ${formatINR(activeProduct.maxAmount)}`}
        >
          <TextInput
            id="requestedAmount"
            type="number"
            min={activeProduct.minAmount}
            max={activeProduct.maxAmount}
            step={activeProduct.stepAmount}
            hasError={Boolean(errors.requestedAmount)}
            leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
            trailingAddon={
              <span className="tabular-nums font-semibold text-slate-600">
                {formatINR(safeAmount)}
              </span>
            }
            className="pr-32 tabular-nums font-semibold"
            {...register('requestedAmount', { valueAsNumber: true })}
          />
        </FormField>

        <div className="pt-1">
          <input
            type="range"
            aria-label="Adjust requested loan amount"
            min={activeProduct.minAmount}
            max={activeProduct.maxAmount}
            step={activeProduct.stepAmount}
            value={Math.min(
              Math.max(safeAmount || activeProduct.minAmount, activeProduct.minAmount),
              activeProduct.maxAmount,
            )}
            onChange={(event) => {
              setValue('requestedAmount', Number(event.target.value), {
                shouldDirty: true,
                shouldTouch: true,
                shouldValidate: true,
              })
            }}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-600"
          />
          <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-500 tabular-nums">
            <span>{formatINR(activeProduct.minAmount)}</span>
            <span>{formatINR(activeProduct.maxAmount)}</span>
          </div>
        </div>
      </div>

      {/* Tenure */}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="tenureMonths"
          label="Repayment tenure (months)"
          required
          error={errors.tenureMonths?.message}
          hint={`Up to ${activeProduct.maxTenureMonths} months for ${activeProduct.label}`}
        >
          <TextInput
            id="tenureMonths"
            type="number"
            min={6}
            max={activeProduct.maxTenureMonths}
            step={1}
            hasError={Boolean(errors.tenureMonths)}
            trailingAddon={<span>months</span>}
            className="pr-20 tabular-nums font-semibold"
            {...register('tenureMonths', { valueAsNumber: true })}
          />
        </FormField>

        <div className="space-y-1.5">
          <span className="text-sm font-medium text-slate-800">Quick tenure presets</span>
          <div className="flex flex-wrap gap-2 pt-0.5">
            {activeProduct.tenureOptions.map((months) => {
              const isSelected = safeTenure === months
              return (
                <button
                  key={months}
                  type="button"
                  onClick={() =>
                    setValue('tenureMonths', months, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    })
                  }
                  className={[
                    'h-11 cursor-pointer rounded-xl border px-3.5 text-xs font-semibold tabular-nums transition-colors',
                    isSelected
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {months >= 60 && months % 12 === 0
                    ? `${months / 12} yrs`
                    : `${months} mo`}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Indicative EMI Snapshot */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-blue-200/80 bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">
              Indicative monthly EMI
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {formatINR(estimatedEmi)}
              <span className="ml-1 text-sm font-medium text-slate-400">/ month</span>
            </p>
          </div>
        </div>
        <div className="flex gap-5 border-t border-white/10 pt-3 text-xs sm:border-t-0 sm:pt-0 sm:text-right">
          <div>
            <p className="text-slate-400">Benchmark APR</p>
            <p className="mt-0.5 font-semibold tabular-nums text-white">
              {activeProduct.indicativeApr}% p.a.
            </p>
          </div>
          <div>
            <p className="text-slate-400">Tenure</p>
            <p className="mt-0.5 font-semibold tabular-nums text-white">
              {safeTenure > 0 ? `${safeTenure} months` : '—'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
