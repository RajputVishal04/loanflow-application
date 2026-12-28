import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  PenTool,
  UploadCloud,
} from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import {
  EMPLOYMENT_TYPE_OPTIONS,
  formatINR,
  LOAN_PRODUCTS,
  RESIDENCE_TYPE_OPTIONS,
} from '../../constants/loanOptions'
import type { LoanApplicationFormValues, LoanType } from '../../schemas/loanSchema'

const LOAN_SPECIFIC_SCHEMA_PREVIEW: Record<
  LoanType,
  { heading: string; fields: { name: string; description: string; type: string }[] }
> = {
  personal: {
    heading: 'Personal Loan branch',
    fields: [
      {
        name: 'loanPurpose',
        description: 'Intended end-use (medical, wedding, travel, consolidation, etc.)',
        type: 'string',
      },
      {
        name: 'employerName',
        description: 'Registered legal name of your current employer',
        type: 'string',
      },
    ],
  },
  home: {
    heading: 'Home Loan branch',
    fields: [
      {
        name: 'propertyType',
        description: 'Apartment, independent house, villa, plot, or resale unit',
        type: 'enum',
      },
      {
        name: 'propertyValue',
        description: 'Total agreement / market valuation of the property',
        type: 'number',
      },
      {
        name: 'downPayment',
        description: 'Upfront equity contribution toward the purchase',
        type: 'number',
      },
      {
        name: 'builderName',
        description: 'Developer or seller entity name',
        type: 'string',
      },
    ],
  },
  business: {
    heading: 'Business Loan branch',
    fields: [
      {
        name: 'businessName',
        description: 'Registered entity / trade name',
        type: 'string',
      },
      {
        name: 'gstin',
        description: '15-character Goods and Services Tax Identification Number',
        type: 'regex',
      },
      {
        name: 'businessVintageYears',
        description: 'Completed years of active business operations',
        type: 'number',
      },
      {
        name: 'annualTurnover',
        description: 'Audited annual gross turnover (INR)',
        type: 'number',
      },
    ],
  },
}

function PlaceholderBanner({
  icon: Icon,
  partLabel,
  title,
  description,
}: {
  icon: typeof Layers
  partLabel: string
  title: string
  description: string
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-slate-200">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200/80">
            Scheduled for {partLabel}
          </span>
          <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
          <p className="max-w-xl text-sm leading-relaxed text-slate-600">
            {description}
          </p>
        </div>
      </div>
    </div>
  )
}

export function Step6LoanSpecificPlaceholder() {
  const { watch } = useFormContext<LoanApplicationFormValues>()
  const loanType = watch('loanType')
  const preview = LOAN_SPECIFIC_SCHEMA_PREVIEW[loanType]
  const product = LOAN_PRODUCTS.find((item) => item.type === loanType)

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        icon={Layers}
        partLabel="Part 2"
        title={`${product?.label ?? 'Loan'} conditional fields`}
        description="The Zod discriminated union on loanType is already wired and validated in loanSchema.ts. Interactive inputs for each product branch will be rendered here in Part 2."
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Active Schema Branch · {preview.heading}
          </p>
          <code className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
            loanType: &apos;{loanType}&apos;
          </code>
        </div>
        <div className="divide-y divide-slate-100">
          {preview.fields.map((field) => (
            <div
              key={field.name}
              className="flex flex-col justify-between gap-1 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {field.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{field.description}</p>
              </div>
              <span className="w-fit shrink-0 rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-600">
                {field.type}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Tip: Jump back to <strong>Step 1 (Loan Selection)</strong> and switch loan types
        to see this discriminated-union preview update dynamically.
      </p>
    </div>
  )
}

const PLANNED_DOCUMENT_SLOTS = [
  { category: 'identity', label: 'PAN Card Copy', hint: 'PDF, JPG, or PNG' },
  {
    category: 'address',
    label: 'Aadhaar / Address Proof',
    hint: 'Front and back combined',
  },
  {
    category: 'income',
    label: 'Bank Statements (6 months)',
    hint: 'Salary / primary operating account',
  },
  {
    category: 'income',
    label: 'Salary Slips / ITR',
    hint: 'Latest 3 months or last 2 FYs',
  },
] as const

export function Step7DocumentsPlaceholder() {
  const { watch } = useFormContext<LoanApplicationFormValues>()
  const documents = watch('documents')

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        icon={UploadCloud}
        partLabel="Part 4"
        title="Document upload & client-side compression"
        description="Drag-and-drop uploads, preview thumbnails, MIME/size checks, and client-side compression are intentionally deferred to Part 4. The documents array is scaffolded in form state."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {PLANNED_DOCUMENT_SLOTS.map((slot) => (
          <div
            key={slot.label}
            className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 opacity-90"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">{slot.label}</p>
              <p className="mt-0.5 text-xs text-slate-500">{slot.hint}</p>
              <span className="mt-2 inline-block rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                category: {slot.category}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        Current form state:{' '}
        <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
          documents.length === {documents.length}
        </code>
      </p>
    </div>
  )
}

export function Step8SignaturePlaceholder() {
  const { watch } = useFormContext<LoanApplicationFormValues>()
  const signatureDataUrl = watch('signatureDataUrl')
  const termsAccepted = watch('termsAccepted')

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        icon={PenTool}
        partLabel="Part 4"
        title="Digital E-Signature & borrower declaration"
        description="The interactive canvas signature pad and enforceable consent declaration will be wired in Part 4. Schema fields signatureDataUrl and termsAccepted are already registered."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center">
          <PenTool className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-600">
            Signature canvas preview area
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
            signatureDataUrl: {signatureDataUrl ? 'captured' : '"" (empty scaffold)'}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
          <span>
            Declaration field:{' '}
            <code className="font-mono font-semibold text-slate-800">termsAccepted</code>
          </span>
          <span className="rounded-md bg-white px-2 py-0.5 font-mono font-semibold text-slate-700 ring-1 ring-slate-200">
            {String(termsAccepted)}
          </span>
        </div>
      </div>
    </div>
  )
}

function maskAadhaar(value: string): string {
  if (!/^\d{12}$/.test(value)) return value || '—'
  return `XXXX XXXX ${value.slice(8)}`
}

export function Step9ReviewPlaceholder() {
  const { getValues } = useFormContext<LoanApplicationFormValues>()
  const values = getValues()
  const product = LOAN_PRODUCTS.find((item) => item.type === values.loanType)
  const residenceLabel =
    RESIDENCE_TYPE_OPTIONS.find((item) => item.value === values.residenceType)?.label ??
    values.residenceType
  const employmentLabel =
    EMPLOYMENT_TYPE_OPTIONS.find((item) => item.value === values.employmentType)?.label ??
    values.employmentType

  const summarySections = [
    {
      title: 'Loan Selection',
      rows: [
        ['Product', product?.label ?? values.loanType],
        ['Requested amount', formatINR(values.requestedAmount)],
        ['Tenure', `${values.tenureMonths} months`],
      ],
    },
    {
      title: 'Applicant Profile',
      rows: [
        ['Full name', values.fullName || '—'],
        ['Email', values.email || '—'],
        ['Mobile', values.phone ? `+91 ${values.phone}` : '—'],
        ['Date of birth', values.dob || '—'],
      ],
    },
    {
      title: 'KYC & Address',
      rows: [
        ['PAN', `${values.panNumber || '—'} (${values.panVerified ? 'flagged' : 'pending'})`],
        [
          'Aadhaar',
          `${maskAadhaar(values.aadhaarNumber)} (${values.aadhaarVerified ? 'flagged' : 'pending'})`,
        ],
        [
          'Address',
          [values.addressLine1, values.city, values.state, values.pincode]
            .filter(Boolean)
            .join(', ') || '—',
        ],
        ['Residence', residenceLabel],
      ],
    },
    {
      title: 'Employment & Income',
      rows: [
        ['Employment type', employmentLabel],
        ['Monthly income', formatINR(values.monthlyIncome)],
        ['Existing EMIs', formatINR(values.existingEmi)],
        ['Experience', `${values.workExperienceYears} years`],
      ],
    },
  ]

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        icon={ClipboardCheck}
        partLabel="Part 6"
        title="Full summary & instant pre-approval engine"
        description="Underwriting scoring, downloadable summary PDF, and final submission live in Part 6. Below is a live read-only preview confirming state preservation across all 9 steps."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {summarySections.map((section) => (
          <div
            key={section.title}
            className="rounded-2xl border border-slate-200 bg-white p-4"
          >
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              {section.title}
            </h3>
            <dl className="mt-3 space-y-2.5 text-sm">
              {section.rows.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="text-right text-xs font-semibold text-slate-900 break-words tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}
