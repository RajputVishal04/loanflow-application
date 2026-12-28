import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  verifyAadhaarApi,
  verifyPanApi,
  type AadhaarVerifyResponse,
  type PANVerifyResponse,
} from '../../lib/api'
import {
  AADHAAR_REGEX,
  PAN_REGEX,
  type LoanApplicationFormValues,
} from '../../schemas/loanSchema'
import { FormField } from '../ui/FormField'
import { TextInput } from '../ui/TextInput'

export function Step3KycVerification() {
  const {
    register,
    watch,
    setValue,
    clearErrors,
    formState: { errors, touchedFields },
  } = useFormContext<LoanApplicationFormValues>()

  const panNumber = watch('panNumber')
  const aadhaarNumber = watch('aadhaarNumber')
  const panVerified = watch('panVerified')
  const aadhaarVerified = watch('aadhaarVerified')
  const fullName = watch('fullName')

  const [panLoading, setPanLoading] = useState(false)
  const [panError, setPanError] = useState<string | null>(null)
  const [panDetails, setPanDetails] = useState<PANVerifyResponse | null>(null)

  const [aadhaarLoading, setAadhaarLoading] = useState(false)
  const [aadhaarError, setAadhaarError] = useState<string | null>(null)
  const [aadhaarDetails, setAadhaarDetails] = useState<AadhaarVerifyResponse | null>(null)

  const isPanFormatValid = PAN_REGEX.test(panNumber.trim())
  const isAadhaarFormatValid = AADHAAR_REGEX.test(aadhaarNumber.trim())

  const panField = register('panNumber')
  const aadhaarField = register('aadhaarNumber')

  const handleVerifyPan = async () => {
    setPanError(null)
    if (!isPanFormatValid) {
      setPanError('Enter a valid 10-character PAN (e.g. ABCDE1234F) before verifying.')
      return
    }
    setPanLoading(true)
    try {
      const result = await verifyPanApi(panNumber, fullName)
      if (result.verified) {
        setPanDetails(result)
        setValue('panVerified', true, { shouldDirty: true, shouldValidate: true })
        clearErrors('panVerified')
      } else {
        setPanDetails(null)
        setValue('panVerified', false, { shouldDirty: true, shouldValidate: false })
        setPanError('PAN verification failed. Please check the number and try again.')
      }
    } catch (err) {
      setPanDetails(null)
      setValue('panVerified', false, { shouldDirty: true, shouldValidate: false })
      setPanError(
        err instanceof Error ? err.message : 'Unable to verify PAN right now.',
      )
    } finally {
      setPanLoading(false)
    }
  }

  const handleVerifyAadhaar = async () => {
    setAadhaarError(null)
    if (!isAadhaarFormatValid) {
      setAadhaarError('Enter a valid 12-digit numeric Aadhaar number before verifying.')
      return
    }
    setAadhaarLoading(true)
    try {
      const result = await verifyAadhaarApi(aadhaarNumber)
      if (result.verified) {
        setAadhaarDetails(result)
        setValue('aadhaarVerified', true, { shouldDirty: true, shouldValidate: true })
        clearErrors('aadhaarVerified')
      } else {
        setAadhaarDetails(null)
        setValue('aadhaarVerified', false, { shouldDirty: true, shouldValidate: false })
        setAadhaarError('Aadhaar verification failed. Please check the number and try again.')
      }
    } catch (err) {
      setAadhaarDetails(null)
      setValue('aadhaarVerified', false, { shouldDirty: true, shouldValidate: false })
      setAadhaarError(
        err instanceof Error ? err.message : 'Unable to verify Aadhaar right now.',
      )
    } finally {
      setAadhaarLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/60 p-4 text-xs text-blue-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
        <p className="leading-relaxed">
          Verify both your <strong>PAN</strong> and <strong>Aadhaar</strong> to proceed.
          Simulated test rules: PAN starting with <code className="font-mono font-semibold">ZZZZZ</code>{' '}
          or Aadhaar starting with <code className="font-mono font-semibold">0000</code> will fail verification.
        </p>
      </div>

      {/* PAN Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Permanent Account Number (PAN)</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Format: 5 uppercase letters, 4 digits, 1 uppercase letter
            </p>
          </div>
          {panVerified ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Verified
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Pending KYC
            </span>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField
              id="panNumber"
              label="PAN number"
              required
              error={errors.panNumber?.message}
              hint="Auto-formatted to uppercase. Example: ABCDE1234F"
            >
              <TextInput
                id="panNumber"
                type="text"
                monospace
                maxLength={10}
                placeholder="ABCDE1234F"
                hasError={Boolean(errors.panNumber || panError)}
                trailingAddon={
                  isPanFormatValid && panVerified ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  ) : undefined
                }
                {...panField}
                onChange={(event) => {
                  const upper = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                  setValue('panNumber', upper, {
                    shouldDirty: true,
                    shouldTouch: true,
                    shouldValidate: Boolean(touchedFields.panNumber),
                  })
                  // Automatically reset verification if edited after verifying
                  if (panVerified || panDetails) {
                    setValue('panVerified', false, { shouldDirty: true, shouldValidate: false })
                    setPanDetails(null)
                  }
                  if (panError) setPanError(null)
                }}
              />
            </FormField>
          </div>

          <button
            type="button"
            onClick={() => void handleVerifyPan()}
            disabled={panLoading || panVerified || !isPanFormatValid}
            className={[
              'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed sm:mb-[22px]',
              panVerified
                ? 'bg-emerald-600 text-white opacity-90'
                : 'bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600',
            ].join(' ')}
          >
            {panLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Verifying…
              </>
            ) : panVerified ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Verified
              </>
            ) : (
              'Verify PAN'
            )}
          </button>
        </div>

        {panVerified && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                PAN Verified {panDetails?.status ? `· Status: ${panDetails.status}` : ''}
              </p>
              {panDetails?.holderName && (
                <p className="mt-0.5 text-emerald-800">
                  Registered Holder: <strong className="font-semibold">{panDetails.holderName}</strong>
                </p>
              )}
            </div>
          </div>
        )}

        {(panError || errors.panVerified?.message) && !panVerified && (
          <p
            role="alert"
            className="flex items-start gap-1.5 text-xs font-medium text-rose-600"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{panError ?? errors.panVerified?.message}</span>
          </p>
        )}
      </div>

      {/* Aadhaar Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Aadhaar Number</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              12-digit numeric UIDAI identifier without spaces or hyphens
            </p>
          </div>
          {aadhaarVerified ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Verified
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Pending KYC
            </span>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField
              id="aadhaarNumber"
              label="Aadhaar number"
              required
              error={errors.aadhaarNumber?.message}
              hint="Example: 123456789012"
            >
              <TextInput
                id="aadhaarNumber"
                type="text"
                inputMode="numeric"
                monospace
                maxLength={12}
                placeholder="123456789012"
                hasError={Boolean(errors.aadhaarNumber || aadhaarError)}
                trailingAddon={
                  isAadhaarFormatValid && aadhaarVerified ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  ) : undefined
                }
                {...aadhaarField}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, '').slice(0, 12)
                  setValue('aadhaarNumber', digits, {
                    shouldDirty: true,
                    shouldTouch: true,
                    shouldValidate: Boolean(touchedFields.aadhaarNumber),
                  })
                  // Automatically reset verification if edited after verifying
                  if (aadhaarVerified || aadhaarDetails) {
                    setValue('aadhaarVerified', false, {
                      shouldDirty: true,
                      shouldValidate: false,
                    })
                    setAadhaarDetails(null)
                  }
                  if (aadhaarError) setAadhaarError(null)
                }}
              />
            </FormField>
          </div>

          <button
            type="button"
            onClick={() => void handleVerifyAadhaar()}
            disabled={aadhaarLoading || aadhaarVerified || !isAadhaarFormatValid}
            className={[
              'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed sm:mb-[22px]',
              aadhaarVerified
                ? 'bg-emerald-600 text-white opacity-90'
                : 'bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600',
            ].join(' ')}
          >
            {aadhaarLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Verifying…
              </>
            ) : aadhaarVerified ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Verified
              </>
            ) : (
              'Verify Aadhaar'
            )}
          </button>
        </div>

        {aadhaarVerified && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Aadhaar e-KYC Verified{' '}
                {aadhaarDetails?.kycStatus ? `· ${aadhaarDetails.kycStatus}` : ''}
              </p>
              {aadhaarDetails?.maskedNumber && (
                <p className="mt-0.5 font-mono text-emerald-800">
                  UID: {aadhaarDetails.maskedNumber}
                </p>
              )}
            </div>
          </div>
        )}

        {(aadhaarError || errors.aadhaarVerified?.message) && !aadhaarVerified && (
          <p
            role="alert"
            className="flex items-start gap-1.5 text-xs font-medium text-rose-600"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{aadhaarError ?? errors.aadhaarVerified?.message}</span>
          </p>
        )}
      </div>
    </div>
  )
}
