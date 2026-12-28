import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Eraser,
  PenTool,
  Save,
  ShieldCheck,
} from 'lucide-react'
import SignatureCanvas from 'react-signature-canvas'
import { useFormContext } from 'react-hook-form'

import type { LoanApplicationFormValues } from '../../schemas/loanSchema'

export function Step8ESignature() {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<LoanApplicationFormValues>()

  const sigCanvasRef = useRef<SignatureCanvas | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const [canvasWidth, setCanvasWidth] = useState(560)
  const [hasStroke, setHasStroke] = useState(false)
  const [padError, setPadError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const signatureDataUrl = watch('signatureDataUrl')
  const termsAccepted = watch('termsAccepted')
  const fullName = watch('fullName')

  // Keep canvas dimensions responsive to container width so pointer mapping stays exact.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateWidth = () => {
      const nextWidth = Math.max(240, Math.floor(el.clientWidth))
      setCanvasWidth(nextWidth)
    }

    updateWidth()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      updateWidth()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const handleClear = () => {
    sigCanvasRef.current?.clear()
    setHasStroke(false)
    setPadError(null)
    setJustSaved(false)
    setValue('signatureDataUrl', '', { shouldDirty: true, shouldValidate: true })
  }

  const handleSaveSignature = () => {
    const pad = sigCanvasRef.current
    if (!pad || pad.isEmpty()) {
      setPadError('Please draw your signature inside the box before saving.')
      setJustSaved(false)
      return
    }

    let dataUrl = ''
    try {
      dataUrl = pad.getTrimmedCanvas().toDataURL('image/png')
    } catch {
      dataUrl = pad.getCanvas().toDataURL('image/png')
    }

    setValue('signatureDataUrl', dataUrl, { shouldDirty: true, shouldValidate: true })
    setPadError(null)
    setJustSaved(true)
  }

  return (
    <div className="space-y-6">
      {/* Signature Pad Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70">
              <PenTool className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Draw your digital signature
              </h3>
              <p className="text-xs text-slate-500">
                Use your mouse, trackpad, or touch screen to sign as{' '}
                <strong className="text-slate-700">{fullName || 'the applicant'}</strong>.
              </p>
            </div>
          </div>

          {signatureDataUrl && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Signature saved
            </span>
          )}
        </div>

        {/* Responsive Canvas Wrapper */}
        <div
          ref={containerRef}
          className="relative mt-4 w-full overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 transition-colors focus-within:border-blue-500"
        >
          {!hasStroke && !signatureDataUrl && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400">
              <PenTool className="h-5 w-5 opacity-60" aria-hidden="true" />
              <span className="mt-1.5 text-xs font-medium">Sign inside this area</span>
            </div>
          )}

          <SignatureCanvas
            ref={sigCanvasRef}
            penColor="#0f172a"
            backgroundColor="rgba(255,255,255,0)"
            minWidth={1.2}
            maxWidth={2.6}
            onBegin={() => {
              setHasStroke(true)
              setPadError(null)
              setJustSaved(false)
            }}
            canvasProps={{
              width: canvasWidth,
              height: 190,
              className: 'block w-full touch-none cursor-crosshair',
              'aria-label': 'Signature pad canvas',
            }}
          />

          <div className="pointer-events-none absolute right-6 bottom-6 left-6 border-b border-slate-300/80" />
        </div>

        {/* Pad Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>

          <button
            type="button"
            onClick={handleSaveSignature}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/25"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save Signature
          </button>
        </div>

        {(padError || errors.signatureDataUrl?.message) && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-1.5 text-xs font-medium text-rose-600"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{padError ?? errors.signatureDataUrl?.message}</span>
          </p>
        )}

        {justSaved && signatureDataUrl && (
          <p
            role="status"
            className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Signature captured and stored securely in your application draft.</span>
          </p>
        )}
      </div>

      {/* Captured Signature Preview */}
      {signatureDataUrl && (
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Captured Signature Preview
            </p>
            <span className="font-mono text-[10px] font-medium text-emerald-700">
              PNG Data URL stored ({Math.round(signatureDataUrl.length / 1024)} KB)
            </span>
          </div>
          <div className="mt-3 flex h-28 items-center justify-center rounded-xl border border-emerald-200/70 bg-white p-3">
            <img
              src={signatureDataUrl}
              alt="Captured applicant signature preview"
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      )}

      {/* Terms & Borrower Declaration */}
      <div
        className={[
          'rounded-2xl border p-4 transition-colors sm:p-5',
          termsAccepted
            ? 'border-blue-300 bg-blue-50/40'
            : errors.termsAccepted?.message
              ? 'border-rose-300 bg-rose-50/40'
              : 'border-slate-200 bg-slate-50/60',
        ].join(' ')}
      >
        <label
          htmlFor="termsAccepted"
          className="flex cursor-pointer items-start gap-3 select-none"
        >
          <input
            id="termsAccepted"
            type="checkbox"
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-2 focus:ring-blue-600/30"
            {...register('termsAccepted')}
          />
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Borrower Declaration &amp; Consent
            </p>
            <p className="text-xs leading-relaxed text-slate-600">
              I confirm that all information and uploaded documents provided in this
              application are true, accurate, and complete to the best of my knowledge. I
              authorize LoanFlow and its lending partners to verify my KYC details, credit
              bureau history, and financial documents for processing this loan application.
            </p>
          </div>
        </label>

        {errors.termsAccepted?.message && (
          <p
            role="alert"
            className="mt-2.5 flex items-start gap-1.5 pl-7 text-xs font-medium text-rose-600"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.termsAccepted.message}</span>
          </p>
        )}
      </div>
    </div>
  )
}
