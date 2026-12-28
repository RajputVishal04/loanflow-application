import { BriefcaseBusiness, Building2, IndianRupee, Stethoscope } from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import { EMPLOYMENT_TYPE_OPTIONS, formatINR } from '../../constants/loanOptions'
import type { LoanApplicationFormValues } from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { TextInput } from '../ui/TextInput'

const EMPLOYMENT_ICONS = {
  salaried: Building2,
  self_employed_professional: Stethoscope,
  self_employed_business: BriefcaseBusiness,
} as const

export function Step5EmploymentIncome() {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()

  const employmentType = watch('employmentType')
  const monthlyIncome = watch('monthlyIncome')
  const existingEmi = watch('existingEmi')

  const safeIncome = Number.isFinite(monthlyIncome) && monthlyIncome > 0 ? monthlyIncome : 0
  const safeEmi = Number.isFinite(existingEmi) && existingEmi >= 0 ? existingEmi : 0
  const foirRatio = safeIncome > 0 ? Math.min(Math.round((safeEmi / safeIncome) * 100), 100) : 0
  const monthlySurplus = Math.max(safeIncome - safeEmi, 0)

  const foirTone =
    foirRatio <= 40
      ? { label: 'Healthy obligations', bar: 'bg-emerald-500', text: 'text-emerald-700' }
      : foirRatio <= 55
        ? { label: 'Moderate obligations', bar: 'bg-amber-500', text: 'text-amber-700' }
        : { label: 'High obligations', bar: 'bg-rose-500', text: 'text-rose-700' }

  return (
    <div className="space-y-6">
      {/* Employment Type Selector */}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-slate-800">
          Employment profile<span className="ml-0.5 text-rose-500">*</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {EMPLOYMENT_TYPE_OPTIONS.map((option) => {
            const Icon = EMPLOYMENT_ICONS[option.value]
            const isSelected = employmentType === option.value

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  setValue('employmentType', option.value, {
                    shouldDirty: true,
                    shouldTouch: true,
                    shouldValidate: true,
                  })
                }
                className={[
                  'flex cursor-pointer flex-col rounded-2xl border p-4 text-left transition-all outline-none focus-visible:ring-4 focus-visible:ring-blue-600/20',
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-9 w-9 items-center justify-center rounded-xl',
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-900 leading-snug">
                  {option.label}
                </p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {option.description}
                </p>
              </button>
            )
          })}
        </div>
        {errors.employmentType?.message && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {errors.employmentType.message}
          </p>
        )}
      </fieldset>

      {/* Income & Obligations */}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="monthlyIncome"
          label="Monthly net income"
          required
          error={errors.monthlyIncome?.message}
          hint="Take-home salary or average monthly net profit."
        >
          <TextInput
            id="monthlyIncome"
            type="number"
            min={10_000}
            step={1_000}
            leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
            className="tabular-nums font-semibold"
            hasError={Boolean(errors.monthlyIncome)}
            {...register('monthlyIncome', { valueAsNumber: true })}
          />
        </FormField>

        <FormField
          id="existingEmi"
          label="Existing monthly EMIs"
          required
          error={errors.existingEmi?.message}
          hint="Enter 0 if you have no active loan repayments."
        >
          <TextInput
            id="existingEmi"
            type="number"
            min={0}
            step={500}
            leadingAddon={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
            className="tabular-nums font-semibold"
            hasError={Boolean(errors.existingEmi)}
            {...register('existingEmi', { valueAsNumber: true })}
          />
        </FormField>

        <div className="sm:col-span-2">
          <FormField
            id="workExperienceYears"
            label="Total work / business experience"
            required
            error={errors.workExperienceYears?.message}
            hint="Years of continuous employment or active business operations."
          >
            <TextInput
              id="workExperienceYears"
              type="number"
              min={0}
              max={60}
              step={0.5}
              trailingAddon={<span>years</span>}
              className="pr-16 tabular-nums font-semibold"
              hasError={Boolean(errors.workExperienceYears)}
              {...register('workExperienceYears', { valueAsNumber: true })}
            />
          </FormField>
        </div>
      </div>

      {/* Live FOIR Ratio Indicator */}
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Current Debt-to-Income Snapshot (FOIR)
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              Available monthly surplus:{' '}
              <span className="font-bold tabular-nums text-slate-900">
                {formatINR(monthlySurplus)}
              </span>
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-2xl font-bold tabular-nums text-slate-900">
              {foirRatio}%
            </p>
            <p className={`text-xs font-semibold ${foirTone.text}`}>{foirTone.label}</p>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-300 ${foirTone.bar}`}
            style={{ width: `${foirRatio}%` }}
          />
        </div>
      </div>
    </div>
  )
}
