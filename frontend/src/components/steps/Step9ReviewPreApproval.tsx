import { useCallback, useEffect, useState } from 'react'
import { jsPDF } from 'jspdf'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  BUSINESS_ENTITY_OPTIONS,
  EMPLOYMENT_CATEGORY_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  formatINR,
  LOAN_PRODUCTS,
  LOAN_PURPOSE_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  RESIDENCE_TYPE_OPTIONS,
} from '../../constants/loanOptions'
import {
  calculateEligibilityApi,
  saveApplicationDraftApi,
  type EligibilityDecision,
  type EligibilityResponse,
} from '../../lib/api'
import {
  loanSchema,
  type LoanApplicationFormValues,
} from '../../schemas/loanSchema'
import { useLoanStore } from '../../store/useLoanStore'

function maskAadhaar(value: string): string {
  if (!/^\d{12}$/.test(value)) return value || '—'
  return `XXXX XXXX ${value.slice(8)}`
}

const DECISION_CONFIG: Record<
  EligibilityDecision,
  {
    label: string
    badgeClass: string
    cardClass: string
    icon: typeof ShieldCheck
  }
> = {
  PRE_APPROVED: {
    label: 'PRE-APPROVED',
    badgeClass: 'bg-emerald-600 text-white',
    cardClass: 'border-emerald-200 bg-emerald-50/50',
    icon: ShieldCheck,
  },
  CONDITIONAL: {
    label: 'CONDITIONAL APPROVAL',
    badgeClass: 'bg-amber-500 text-white',
    cardClass: 'border-amber-200 bg-amber-50/50',
    icon: AlertTriangle,
  },
  MANUAL_REVIEW: {
    label: 'MANUAL REVIEW',
    badgeClass: 'bg-rose-600 text-white',
    cardClass: 'border-rose-200 bg-rose-50/50',
    icon: ShieldAlert,
  },
}

function pdfINR(amount: number): string {
  if (!Number.isFinite(amount)) return 'INR 0'
  return `INR ${Math.round(amount).toLocaleString('en-IN')}`
}

export function Step9ReviewPreApproval() {
  const { getValues } = useFormContext<LoanApplicationFormValues>()
  const {
    draftId,
    applicationStatus,
    setApplicationStatus,
    setSaveStatus,
    markStepCompleted,
  } = useLoanStore()

  const values = getValues()
  const product = LOAN_PRODUCTS.find((item) => item.type === values.loanType)

  const [eligibility, setEligibility] = useState<EligibilityResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Check cross-step Zod validation issues to surface clearly on Step 9
  const parsed = loanSchema.safeParse(values)
  const crossStepIssues = parsed.success
    ? []
    : parsed.error.issues.filter((issue) => issue.code === 'custom')

  const fetchEligibility = useCallback(async () => {
    setLoading(true)
    setApiError(null)
    try {
      const current = getValues()
      const payload = {
        loanType: current.loanType,
        requestedAmount: Number(current.requestedAmount) || 0,
        tenureMonths: Number(current.tenureMonths) || 12,
        monthlyIncome: Number(current.monthlyIncome) || 0,
        existingEmis: Number(current.existingEmi) || 0,
        propertyValue:
          current.loanType === 'home' && Number(current.propertyValue) > 0
            ? Number(current.propertyValue)
            : undefined,
        annualTurnover:
          current.loanType === 'business' && Number(current.annualTurnover) >= 0
            ? Number(current.annualTurnover)
            : undefined,
        businessVintageYears:
          current.loanType === 'business' && Number(current.businessVintageYears) >= 0
            ? Number(current.businessVintageYears)
            : undefined,
      }
      const result = await calculateEligibilityApi(payload)
      setEligibility(result)
    } catch (err) {
      setEligibility(null)
      setApiError(
        err instanceof Error
          ? err.message
          : 'Failed to calculate loan eligibility. Ensure the backend is running.',
      )
    } finally {
      setLoading(false)
    }
  }, [getValues])

  useEffect(() => {
    void fetchEligibility()
  }, [fetchEligibility])

  const handleDownloadPdf = () => {
    if (!eligibility) return
    const current = getValues()
    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    const margin = 48
    let y = 56

    // Header band
    doc.setFillColor(15, 23, 42)
    doc.rect(0, 0, 595.28, 92, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.text('LoanFlow', margin, 44)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.text('Pre-Approval Summary & Eligibility Letter', margin, 64)
    doc.setFontSize(9)
    doc.text(`Reference ID: ${draftId}`, 595.28 - margin, 44, { align: 'right' })
    doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 595.28 - margin, 60, {
      align: 'right',
    })

    y = 122
    doc.setTextColor(15, 23, 42)

    // Decision Banner
    const decisionText = DECISION_CONFIG[eligibility.decision].label
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(`Decision Status: ${decisionText}`, margin, y)
    y += 18
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(71, 85, 105)
    doc.text(`Product: ${product?.label ?? current.loanType.toUpperCase()}`, margin, y)
    doc.text(`Applicant: ${current.fullName || 'N/A'}`, 300, y)
    y += 24

    // Divider
    doc.setDrawColor(226, 232, 240)
    doc.line(margin, y, 595.28 - margin, y)
    y += 22

    // Key Metrics Table
    doc.setTextColor(15, 23, 42)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text('Eligibility Metrics', margin, y)
    y += 18

    const metrics: [string, string][] = [
      ['Requested Loan Amount', pdfINR(eligibility.requestedAmount)],
      ['Max Eligible Amount', pdfINR(eligibility.maxEligibleAmount)],
      ['Interest Rate (p.a.)', `${eligibility.interestRate.toFixed(2)}% (${eligibility.interestRateTier.label})`],
      ['Tenure', `${eligibility.tenureMonths} months`],
      ['Estimated Monthly EMI', pdfINR(eligibility.estimatedMonthlyEmi)],
      ['Total Interest Payable', pdfINR(eligibility.totalInterest)],
      ['Debt-to-Income (DTI)', `${eligibility.dtiPercent.toFixed(2)}%`],
      ['FOIR', `${eligibility.foirPercent.toFixed(2)}%`],
    ]
    if (eligibility.ltvPercent !== null) {
      metrics.push(['Loan-to-Value (LTV)', `${eligibility.ltvPercent.toFixed(2)}%`])
    }

    doc.setFontSize(10)
    for (const [label, value] of metrics) {
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(71, 85, 105)
      doc.text(label, margin, y)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(15, 23, 42)
      doc.text(value, 310, y)
      y += 17
    }

    y += 12
    doc.setDrawColor(226, 232, 240)
    doc.line(margin, y, 595.28 - margin, y)
    y += 22

    // Applicant Summary
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(15, 23, 42)
    doc.text('Applicant Details', margin, y)
    y += 18

    const applicantRows: [string, string][] = [
      ['Full Name', current.fullName || 'N/A'],
      ['Email / Mobile', `${current.email || 'N/A'} | +91 ${current.phone || 'N/A'}`],
      ['PAN / Status', `${current.panNumber || 'N/A'} (${current.panVerified ? 'Verified' : 'Pending'})`],
      ['Aadhaar / Status', `${maskAadhaar(current.aadhaarNumber)} (${current.aadhaarVerified ? 'Verified' : 'Pending'})`],
      ['Monthly Income', pdfINR(current.monthlyIncome)],
      ['Existing Monthly EMIs', pdfINR(current.existingEmi)],
      ['Documents Attached', `${current.documents.length} file(s)`],
    ]

    doc.setFontSize(10)
    for (const [label, value] of applicantRows) {
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(71, 85, 105)
      doc.text(label, margin, y)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(15, 23, 42)
      doc.text(value, 220, y)
      y += 16
    }

    y += 12
    doc.setDrawColor(226, 232, 240)
    doc.line(margin, y, 595.28 - margin, y)
    y += 22

    // Underwriting Reasons
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(15, 23, 42)
    doc.text('Assessment Notes', margin, y)
    y += 16

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(51, 65, 85)
    for (const reason of eligibility.reasons) {
      const safeReason = reason.replace(/₹/g, 'INR ')
      const lines = doc.splitTextToSize(`• ${safeReason}`, 595.28 - margin * 2)
      doc.text(lines, margin, y)
      y += lines.length * 13 + 3
    }

    if (current.signatureDataUrl && current.signatureDataUrl.startsWith('data:image/png')) {
      if (y > 680) {
        doc.addPage()
        y = 56
      }
      y += 18
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(15, 23, 42)
      doc.text('Applicant E-Signature:', margin, y)
      y += 8
      try {
        doc.addImage(current.signatureDataUrl, 'PNG', margin, y, 140, 48)
      } catch {
        // Ignore image embedding errors if data URL is malformed
      }
    }

    doc.setFontSize(8.5)
    doc.setTextColor(148, 163, 184)
    doc.text(
      'This is a computer-generated pre-approval summary and is subject to final underwriting verification.',
      margin,
      804,
    )

    doc.save(`LoanFlow-PreApproval-${draftId.slice(0, 8)}.pdf`)
  }

  const handleSubmitApplication = async () => {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const current = getValues()
      const saved = await saveApplicationDraftApi(draftId, {
        current_step: 9,
        form_data: current as unknown as Record<string, unknown>,
        status: 'SUBMITTED',
      })
      setApplicationStatus('SUBMITTED')
      setSaveStatus('saved', saved.saved_at)
      markStepCompleted(8)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit application.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  // Readable labels for summary cards
  const residenceLabel =
    RESIDENCE_TYPE_OPTIONS.find((item) => item.value === values.residenceType)?.label ??
    values.residenceType
  const employmentLabel =
    EMPLOYMENT_TYPE_OPTIONS.find((item) => item.value === values.employmentType)?.label ??
    values.employmentType

  const loanSpecificRows: [string, string][] =
    values.loanType === 'personal'
      ? [
          [
            'Loan purpose',
            LOAN_PURPOSE_OPTIONS.find((o) => o.value === values.loanPurpose)?.label ??
              values.loanPurpose ??
              '—',
          ],
          ['Employer', values.employerName || '—'],
          [
            'Category',
            EMPLOYMENT_CATEGORY_OPTIONS.find(
              (o) => o.value === values.employmentCategory,
            )?.label ??
              values.employmentCategory ??
              '—',
          ],
        ]
      : values.loanType === 'home'
        ? [
            [
              'Property type',
              PROPERTY_TYPE_OPTIONS.find((o) => o.value === values.propertyType)?.label ??
                values.propertyType ??
                '—',
            ],
            ['Property value', formatINR(values.propertyValue ?? 0)],
            ['Down payment', formatINR(values.downPayment ?? 0)],
            ['Builder / City', `${values.builderName || '—'} · ${values.propertyCity || '—'}`],
          ]
        : [
            ['Business name', values.businessName || '—'],
            [
              'Entity type',
              BUSINESS_ENTITY_OPTIONS.find((o) => o.value === values.businessEntityType)
                ?.label ??
                values.businessEntityType ??
                '—',
            ],
            ['GSTIN', values.gstin || '—'],
            [
              'Vintage / Turnover',
              `${values.businessVintageYears ?? 0} yrs · ${formatINR(values.annualTurnover ?? 0)}`,
            ],
          ]

  const decisionMeta = eligibility ? DECISION_CONFIG[eligibility.decision] : null
  const DecisionIcon = decisionMeta?.icon ?? ShieldCheck

  return (
    <div className="space-y-6">
      {/* Submitted Banner */}
      {applicationStatus === 'SUBMITTED' && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-bold">Application Submitted Successfully</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Your application <span className="font-mono font-semibold">{draftId}</span>{' '}
              has been marked as <strong>SUBMITTED</strong> in the backend database. You
              can still download your Pre-Approval Letter PDF below.
            </p>
          </div>
        </div>
      )}

      {/* Cross-Step Validation Warnings */}
      {crossStepIssues.length > 0 && (
        <div
          role="alert"
          className="space-y-1.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-900"
        >
          <p className="flex items-center gap-1.5 font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            Cross-Step Validation Issues Found
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {crossStepIssues.map((issue, idx) => (
              <li key={`${issue.path.join('.')}-${idx}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Eligibility Dashboard Card */}
      <div
        className={[
          'rounded-2xl border p-5 sm:p-6',
          decisionMeta ? decisionMeta.cardClass : 'border-slate-200 bg-slate-50/70',
        ].join(' ')}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Running eligibility &amp; pre-approval engine…
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Calculating DTI, FOIR, interest rate tier, and maximum eligible limit.
            </p>
          </div>
        ) : apiError ? (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">Eligibility Check Failed</p>
                <p className="mt-0.5 text-xs text-rose-700">{apiError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchEligibility()}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : eligibility && decisionMeta ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${decisionMeta.badgeClass} shadow-sm`}
                >
                  <DecisionIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${decisionMeta.badgeClass}`}
                  >
                    {decisionMeta.label}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {product?.label ?? eligibility.loanType} Eligibility Summary
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void fetchEligibility()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Recalculate
              </button>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-xs">
                <p className="text-[11px] font-medium text-slate-500">Max Eligible</p>
                <p className="mt-1 font-display text-base font-bold text-slate-900 tabular-nums">
                  {formatINR(eligibility.maxEligibleAmount)}
                </p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-xs">
                <p className="text-[11px] font-medium text-slate-500">Interest Rate</p>
                <p className="mt-1 font-display text-base font-bold text-slate-900 tabular-nums">
                  {eligibility.interestRate.toFixed(2)}%
                </p>
                <p className="truncate text-[10px] font-medium text-slate-400">
                  {eligibility.interestRateTier.label}
                </p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-xs">
                <p className="text-[11px] font-medium text-slate-500">Est. Monthly EMI</p>
                <p className="mt-1 font-display text-base font-bold text-blue-700 tabular-nums">
                  {formatINR(eligibility.estimatedMonthlyEmi)}
                </p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-xs">
                <p className="text-[11px] font-medium text-slate-500">DTI Ratio</p>
                <p className="mt-1 font-display text-base font-bold text-slate-900 tabular-nums">
                  {eligibility.dtiPercent.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/90 p-3 shadow-xs">
                <p className="text-[11px] font-medium text-slate-500">FOIR</p>
                <p className="mt-1 font-display text-base font-bold text-slate-900 tabular-nums">
                  {eligibility.foirPercent.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Assessment Reasons */}
            {eligibility.reasons.length > 0 && (
              <div className="rounded-xl border border-white/80 bg-white/80 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Decision Factors
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {eligibility.reasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Download Pre-Approval Letter (PDF)
              </button>

              <button
                type="button"
                onClick={() => void handleSubmitApplication()}
                disabled={submitting || applicationStatus === 'SUBMITTED'}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Submitting…
                  </>
                ) : applicationStatus === 'SUBMITTED' ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Submitted
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit Application
                  </>
                )}
              </button>
            </div>

            {submitError && (
              <p className="text-xs font-medium text-rose-600">{submitError}</p>
            )}
          </div>
        ) : null}
      </div>

      {/* Full Application Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Personal &amp; Contact
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Full name</dt>
              <dd className="font-semibold text-slate-900">{values.fullName || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Email</dt>
              <dd className="truncate font-semibold text-slate-900">{values.email || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Mobile</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {values.phone ? `+91 ${values.phone}` : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Address</dt>
              <dd className="text-right font-semibold text-slate-900">
                {[values.city, values.state, values.pincode].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Residence</dt>
              <dd className="font-semibold text-slate-900">{residenceLabel}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            KYC &amp; Income
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">PAN</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {values.panNumber || '—'}{' '}
                <span
                  className={
                    values.panVerified ? 'text-emerald-600' : 'text-amber-600'
                  }
                >
                  ({values.panVerified ? 'Verified' : 'Pending'})
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Aadhaar</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {maskAadhaar(values.aadhaarNumber)}{' '}
                <span
                  className={
                    values.aadhaarVerified ? 'text-emerald-600' : 'text-amber-600'
                  }
                >
                  ({values.aadhaarVerified ? 'Verified' : 'Pending'})
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Employment</dt>
              <dd className="font-semibold text-slate-900">{employmentLabel}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Monthly income</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatINR(values.monthlyIncome)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Existing EMIs</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatINR(values.existingEmi)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Loan-Specific Details
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Requested / Tenure</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatINR(values.requestedAmount)} · {values.tenureMonths} mo
              </dd>
            </div>
            {loanSpecificRows.map(([label, val]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-semibold text-slate-900">{val}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Documents &amp; E-Signature
          </h4>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <FileCheck2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Uploaded documents
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-800 tabular-nums">
              {values.documents.length} file(s)
            </span>
          </div>

          <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
            {values.signatureDataUrl ? (
              <div className="flex h-16 items-center justify-center bg-white rounded-lg p-1.5">
                <img
                  src={values.signatureDataUrl}
                  alt="Applicant e-signature"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-slate-400">
                No signature captured yet
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
