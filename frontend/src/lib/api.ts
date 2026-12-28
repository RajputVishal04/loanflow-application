const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  code?: string
  details?: unknown

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${path}`
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(url, { ...options, headers })
  } catch (err) {
    throw new ApiError(
      err instanceof Error
        ? `Network error reaching API (${err.message}). Ensure the backend is running at ${API_BASE_URL}.`
        : `Unable to connect to ${API_BASE_URL}.`,
      0,
      'NETWORK_ERROR',
    )
  }

  let data: unknown = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const record = data as Record<string, unknown> | null
    const nestedDetail =
      record && typeof record.detail === 'object' && record.detail !== null
        ? (record.detail as Record<string, unknown>)
        : null
    const message =
      (typeof record?.message === 'string' && record.message) ||
      (typeof nestedDetail?.message === 'string' && nestedDetail.message) ||
      (typeof record?.detail === 'string' && record.detail) ||
      `Request failed with status ${response.status}`
    const code =
      (typeof record?.error === 'string' && record.error) ||
      (typeof nestedDetail?.error === 'string' && nestedDetail.error) ||
      undefined

    throw new ApiError(message, response.status, code, data)
  }

  return data as T
}

// ---------------------------------------------------------------------------
// Types matching FastAPI backend/schemas.py
// ---------------------------------------------------------------------------

export interface PANVerifyResponse {
  verified: boolean
  pan: string
  holderName: string
  status: string
  verifiedAt: string
}

export interface AadhaarVerifyResponse {
  verified: boolean
  maskedNumber: string
  kycStatus: string
  verifiedAt: string
}

export interface AddressSuggestion {
  id: string
  label: string
  street: string
  city: string
  state: string
  pincode: string
}

export interface AddressAutocompleteResponse {
  query: string
  suggestions: AddressSuggestion[]
}

export type ApplicationStatus = 'DRAFT' | 'SUBMITTED'

export interface ApplicationUpsertPayload {
  current_step: number // 1-based (1..9)
  form_data: Record<string, unknown>
  status?: ApplicationStatus
}

export interface ApplicationUpsertResponse {
  draft_id: string
  current_step: number
  status: ApplicationStatus
  saved_at: string
}

export interface ApplicationDetailResponse {
  draft_id: string
  current_step: number
  form_data: Record<string, unknown>
  status: ApplicationStatus
  created_at: string
  updated_at: string
}

export interface EligibilityRequestPayload {
  loanType: 'personal' | 'home' | 'business'
  requestedAmount: number
  tenureMonths: number
  monthlyIncome: number
  existingEmis: number
  propertyValue?: number
  annualTurnover?: number
  businessVintageYears?: number
}

export interface InterestRateTier {
  tier: 'PRIME_LOW' | 'STANDARD' | 'ELEVATED'
  label: string
  annualRate: number
}

export type EligibilityDecision = 'PRE_APPROVED' | 'CONDITIONAL' | 'MANUAL_REVIEW'

export interface EligibilityResponse {
  loanType: 'personal' | 'home' | 'business'
  requestedAmount: number
  tenureMonths: number
  dtiPercent: number
  foirPercent: number
  currentObligationPercent: number
  interestRate: number
  interestRateTier: InterestRateTier
  estimatedMonthlyEmi: number
  totalInterest: number
  totalPayable: number
  maxEligibleAmount: number
  ltvPercent: number | null
  maxLtvPercent: number | null
  decision: EligibilityDecision
  reasons: string[]
}

// ---------------------------------------------------------------------------
// API Methods
// ---------------------------------------------------------------------------

export function verifyPanApi(pan: string, applicantName?: string) {
  return requestJson<PANVerifyResponse>('/api/kyc/verify-pan', {
    method: 'POST',
    body: JSON.stringify({
      pan: pan.trim().toUpperCase(),
      applicantName: applicantName?.trim() || undefined,
    }),
  })
}

export function verifyAadhaarApi(aadhaar: string) {
  return requestJson<AadhaarVerifyResponse>('/api/kyc/verify-aadhaar', {
    method: 'POST',
    body: JSON.stringify({
      aadhaar: aadhaar.replace(/[\s-]+/g, '').trim(),
    }),
  })
}

export function autocompleteAddressApi(query: string, limit = 8) {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  return requestJson<AddressAutocompleteResponse>(
    `/api/address/autocomplete?${params.toString()}`,
    { method: 'GET' },
  )
}

export function saveApplicationDraftApi(
  draftId: string,
  payload: ApplicationUpsertPayload,
) {
  return requestJson<ApplicationUpsertResponse>(`/api/applications/${draftId}`, {
    method: 'PUT',
    body: JSON.stringify({
      current_step: payload.current_step,
      form_data: payload.form_data,
      status: payload.status ?? 'DRAFT',
    }),
  })
}

export function getApplicationDraftApi(draftId: string) {
  return requestJson<ApplicationDetailResponse>(`/api/applications/${draftId}`, {
    method: 'GET',
  })
}

export function calculateEligibilityApi(payload: EligibilityRequestPayload) {
  return requestJson<EligibilityResponse>('/api/eligibility/calculate', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
