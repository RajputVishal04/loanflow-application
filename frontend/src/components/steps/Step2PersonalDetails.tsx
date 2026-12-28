import { useFormContext } from 'react-hook-form'

import { MARITAL_STATUS_OPTIONS } from '../../constants/loanOptions'
import type { LoanApplicationFormValues } from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { SelectInput } from '../ui/SelectInput'
import { TextInput } from '../ui/TextInput'

export function Step2PersonalDetails() {
  const {
    register,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            id="fullName"
            label="Full legal name"
            required
            error={errors.fullName?.message}
            hint="Enter your name exactly as printed on your PAN card."
          >
            <TextInput
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="e.g. Aarav Sharma"
              hasError={Boolean(errors.fullName)}
              {...register('fullName')}
            />
          </FormField>
        </div>

        <FormField
          id="email"
          label="Email address"
          required
          error={errors.email?.message}
          hint="Sanction letters and updates are sent here."
        >
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            placeholder="aarav.sharma@example.com"
            hasError={Boolean(errors.email)}
            {...register('email')}
          />
        </FormField>

        <FormField
          id="phone"
          label="Mobile number"
          required
          error={errors.phone?.message}
          hint="10-digit Indian mobile number (no spaces)."
        >
          <TextInput
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="9876543210"
            leadingAddon={<span className="text-xs font-semibold text-slate-500">+91</span>}
            className="pl-12 tabular-nums"
            hasError={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>

        <FormField
          id="dob"
          label="Date of birth"
          required
          error={errors.dob?.message}
          hint="Applicants must be aged 18–75 years."
        >
          <TextInput
            id="dob"
            type="date"
            autoComplete="bday"
            hasError={Boolean(errors.dob)}
            {...register('dob')}
          />
        </FormField>

        <FormField
          id="maritalStatus"
          label="Marital status"
          required
          error={errors.maritalStatus?.message}
        >
          <SelectInput
            id="maritalStatus"
            hasError={Boolean(errors.maritalStatus)}
            {...register('maritalStatus')}
          >
            {MARITAL_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>
    </div>
  )
}
