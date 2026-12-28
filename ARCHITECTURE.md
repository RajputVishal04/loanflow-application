# LoanFlow — Architecture & Engineering Specification

This document describes the system architecture, validation design, persistence lifecycle, underwriting formulas, and security practices for **LoanFlow** (9-Step Loan Application Platform).

---

## 1. High-Level System Architecture

LoanFlow is structured as a decoupled monorepo with a **React 19 SPA** communicating over JSON REST APIs with a **FastAPI** backend backed by **SQLite 3 (WAL mode)**.

```mermaid
flowchart LR
    subgraph Browser["Frontend — React 19 + Vite (:5173)"]
        UI["9-Step UI Components<br/>(Steps 1–9 + Steppers)"]
        RHF["React Hook Form<br/>&lt;FormProvider&gt;"]
        ZOD["Zod Master Schema<br/>(zodResolver + discriminatedUnion<br/>+ superRefine)"]
        ZUS["Zustand Store<br/>(useLoanStore)<br/>Step, Completion, Save Status"]
        LS["localStorage<br/>loanflow_draft_id<br/>loanflow_draft_data"]
        COMP["Client Utilities<br/>browser-image-compression<br/>react-signature-canvas<br/>jsPDF"]
        API_CLIENT["Typed Fetch Client<br/>src/lib/api.ts"]
    end

    subgraph Backend["Backend — FastAPI + Uvicorn (:8000)"]
        CORS["CORS Middleware"]
        PYD["Pydantic v2 Models<br/>backend/schemas.py"]
        ROUTES["REST Endpoints<br/>backend/main.py"]
        KYC["KYC &amp; Address Service<br/>services/kyc_service.py"]
        ELIG["Eligibility Engine<br/>services/eligibility_service.py"]
        DB_LAYER["DB Helper<br/>backend/database.py"]
    end

    subgraph Storage["Persistence Layer"]
        SQLITE[("SQLite 3 (WAL Mode)<br/>data/loan_applications.db<br/>applications &amp; app_metadata")]
    end

    UI <--> RHF
    RHF <--> ZOD
    UI <--> ZUS
    UI <--> COMP
    ZUS <--> LS
    RHF -->|"1500ms debounced snapshot"| LS
    RHF --> API_CLIENT
    UI --> API_CLIENT

    API_CLIENT <-->|"HTTP/JSON (REST)<br/>or Vite /api proxy"| CORS
    CORS --> ROUTES
    ROUTES <--> PYD
    ROUTES --> KYC
    ROUTES --> ELIG
    ROUTES --> DB_LAYER
    DB_LAYER <--> SQLITE
```

### Key Architectural Boundaries

- **Client-side responsibilities:** Step rendering, interactive EMI/LTV previews, field-level & cross-step schema enforcement, client-side image compression (via Web Worker), canvas signature capture, PDF letter generation (`jsPDF`), and instant offline draft caching.
- **Server-side responsibilities:** Authoritative KYC format validation & verification simulation, curated Indian address search, durable SQLite draft/submission persistence, and underwriting eligibility calculations (EMI, DTI, FOIR, LTV cap, rate tiering, and decisioning).
- **API transport:** `frontend/src/lib/api.ts` targets `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`), while `frontend/vite.config.ts` also defines a dev proxy for `/api`.

---

## 2. State Management & Per-Step Validation Strategy

### Separation of Concerns

| Concern | Owner | Why It Lives There |
| :--- | :--- | :--- |
| **Form Values & Validation Errors** | React Hook Form (`<FormProvider>`) | Avoids unnecessary re-renders across unrelated steps; preserves unmounted step values via `shouldUnregister: false`. |
| **Workflow & UI State** | Zustand (`useLoanStore`) | Lightweight global store for `currentStep`, `completedSteps`, `draftId`, `applicationStatus`, `saveStatus`, and `lastSavedAt`. |
| **Schema Contract** | Zod (`src/schemas/loanSchema.ts`) | Single source of truth for runtime validation and inferred TypeScript types (`LoanApplicationFormValues`). |

### Master Schema Composition (`zodResolver`)

`LoanApplicationShell.tsx` initializes a single top-level `useForm` instance:

```ts
useForm<LoanApplicationFormValues>({
  resolver: zodResolver(loanSchema),
  defaultValues: defaultLoanValues,
  mode: 'onTouched',
  shouldUnregister: false,
})
```

The master `loanSchema` composes three layers:

1. **Shared base object (`baseLoanApplicationSchema`):** Covers common fields across Steps 1–5, Step 7 (`documents`), and Step 8 (`signatureDataUrl`, `termsAccepted`).
   - Regulatory regexes: `PAN_REGEX`, `AADHAAR_REGEX`, `PINCODE_REGEX`, `INDIAN_MOBILE_REGEX`, `GSTIN_REGEX`.
   - Age validation: `isValidApplicantAge()` enforces `18 <= age <= 75`.
   - Hard KYC gate: `panVerified` and `aadhaarVerified` both require `.refine((val) => val === true)`.
2. **Discriminated union (`z.discriminatedUnion('loanType', [...]`)):** Strictly branches Step 6 fields based on `loanType`:
   - `loanType: 'personal'` → `loanPurpose`, `employerName`, `employmentCategory`.
   - `loanType: 'home'` → `propertyType`, `propertyValue`, `downPayment`, `builderName`, `propertyCity`.
   - `loanType: 'business'` → `businessName`, `gstin`, `businessVintageYears`, `annualTurnover`, `businessEntityType`.
   - When the user switches loan type on Step 1, `clearErrors()` purges Step 1 and all `ALL_LOAN_SPECIFIC_FIELDS` so stale branch errors never block progression.
3. **Cross-step rules (`.superRefine()`):** Runs across the combined payload to enforce policy invariants spanning multiple steps:

| Rule Scope | Constraint | Triggered Path |
| :--- | :--- | :--- |
| Product bounds | `minAmount <= requestedAmount <= maxAmount` and `tenureMonths <= maxTenureMonths` (per `LOAN_PRODUCTS`) | `requestedAmount` / `tenureMonths` |
| Global debt ceiling | `existingEmi <= 0.60 * monthlyIncome` | `existingEmi` |
| Personal Loan (Steps 1 & 5) | `requestedAmount <= 24 * monthlyIncome` | `requestedAmount` |
| Home Loan LTV (Steps 1 & 6) | `requestedAmount <= 0.80 * propertyValue` (max 80% LTV) | `requestedAmount` |
| Home Loan down payment (Step 6) | `0.20 * propertyValue <= downPayment <= propertyValue` | `downPayment` |
| Business Loan (Steps 1 & 6) | `requestedAmount <= 0.50 * annualTurnover` | `requestedAmount` |

### Gated Per-Step Progression

Before advancing from step *i*, `LoanApplicationShell.tsx` resolves exact field names via `getStepFields(stepIndex, loanType)` (from `STEP_FIELD_MAP` and `LOAN_SPECIFIC_FIELDS_BY_TYPE`) and calls:

```ts
trigger(fieldsToValidate, { shouldFocus: true })
```

- **Sidebar & mobile stepper gating (`canNavigateToStep`):** Users can jump backward freely, return to any completed step, or move forward only if all preceding steps are in `completedSteps`.
- **Step 9 safety net:** `Step9ReviewPreApproval.tsx` executes `loanSchema.safeParse(values)` and explicitly surfaces any `code === 'custom'` cross-step violations alongside the server eligibility assessment.

> **Known Policy Alignment Note (Frontend vs. Backend):**
> - Personal Loan max amount is ₹40,00,000 in the frontend product selector (`LOAN_PRODUCTS`), while the backend eligibility engine applies an unsecured cap of ₹50,00,000 (`PERSONAL_MAX_AMOUNT`).
> - Business Loan client-side validation flags requests above **50%** of annual turnover, whereas the backend eligibility engine caps `maxEligibleAmount` at a more conservative **25%** of annual turnover.

---

## 3. Auto-Save & Draft Resume Lifecycle

LoanFlow persists drafts across page reloads and temporary backend outages using a **dual-layer strategy**: instant `localStorage` caching paired with debounced SQLite synchronization.

### Storage Keys & Database Schema

- **`localStorage` keys (`useLoanStore.ts`):**
  - `loanflow_draft_id` — RFC-4122 UUID identifying the active application draft.
  - `loanflow_draft_data` — JSON snapshot containing `{ draftId, currentStep, formData, status, savedAt }`.
- **SQLite schema (`backend/database.py`, `PRAGMA journal_mode=WAL`):**
  - `applications(draft_id PK, current_step, form_data JSON, status CHECK('DRAFT'|'SUBMITTED'), created_at, updated_at)`
  - `app_metadata(key PK, value, updated_at)` — tracks `schema_version = '2'`.

### Lifecycle Sequence

```mermaid
sequenceDiagram
    actor User
    participant App as LoanApplicationShell
    participant LS as localStorage
    participant API as FastAPI (/api/applications/{draft_id})
    participant DB as SQLite (WAL)

    Note over App,DB: 1. Application Mount — Resume Detection
    App->>LS: Read loanflow_draft_id
    alt Valid UUID found
        App->>API: GET /api/applications/{draft_id}
        alt Found on backend (200 OK)
            API->>DB: SELECT by draft_id
            DB-->>API: Row (step, form_data, status)
            API-->>App: Show "Resume Saved Application" banner (source: backend)
        else 404 or Backend Offline
            App->>LS: Read loanflow_draft_data
            LS-->>App: If matching draftId + non-empty formData -> banner (source: localStorage)
        end
    end

    Note over User,DB: 2. Editing & Navigation — Debounced Auto-Save
    User->>App: Modify form field or advance step
    App->>App: Clear & reset 1500ms debounce timer
    Note right of App: Guarded by isHydratingRef, resumeCandidate,<br/>skipNextAutoSaveRef, and status !== 'SUBMITTED'
    App->>LS: Write loanflow_draft_data immediately
    App->>API: PUT /api/applications/{draft_id} (1-based current_step)
    alt Backend reachable
        API->>DB: INSERT ... ON CONFLICT(draft_id) DO UPDATE
        DB-->>API: Committed
        API-->>App: { saved_at } -> Badge: "Saved at HH:MM"
    else Network / Server error
        App->>App: Badge: "Saved locally" (no user work lost)
    end

    Note over User,DB: 3. Resume or Start Fresh
    alt User clicks "Resume"
        App->>App: reset(mergedFormData), mark prior steps completed, jump to saved step
    else User clicks "Start Fresh" or "Reset draft"
        App->>App: reset(defaultLoanValues), clear localStorage draft, mint new UUID
    end

    Note over User,DB: 4. Final Submission (Step 9)
    User->>App: Click "Submit Application"
    App->>API: PUT /api/applications/{draft_id} (status: "SUBMITTED")
    API->>DB: Persist final record & lock auto-save
    App->>App: Display SUBMITTED confirmation badge
```

### Edge-Case Protections

- **Hydration guard (`isHydratingRef`):** Prevents `reset(merged)` during draft restoration from immediately triggering a redundant auto-save write (200 ms cool-down).
- **Initial mount guard (`skipNextAutoSaveRef`):** Prevents an empty initial form from overwriting a draft on first render.
- **Submission freeze:** Once `applicationStatus === 'SUBMITTED'`, `persistDraft` becomes a no-op so subsequent browsing cannot mutate a submitted record back to `DRAFT`.
- **Quota resilience:** Writes to `localStorage` are wrapped in `try/catch` so large base64 previews cannot crash the UI.
- **Preserved `created_at`:** SQLite's `ON CONFLICT(draft_id) DO UPDATE` updates `current_step`, `form_data`, `status`, and `updated_at` while retaining the original `created_at` timestamp.

---

## 4. Loan Eligibility Engine Formulas

Implemented in [`backend/services/eligibility_service.py`](./backend/services/eligibility_service.py) and exposed via `POST /api/eligibility/calculate`.

### 4.1 Reducing-Balance Monthly EMI

Given principal $P$, annual interest rate $R$ (in percent), and tenure $n$ (in months):

$$r = \frac{R}{12 \times 100}$$

$$\text{EMI} = P \cdot \frac{r(1 + r)^n}{(1 + r)^n - 1}$$

If $r = 0$, EMI simplifies to $\frac{P}{n}$. Total payable is $\text{EMI} \times n$ and total interest is $\max(0,\ \text{EMI} \times n - P)$.

### 4.2 Maximum Affordable Principal (Inverse EMI)

Given maximum affordable EMI $E_{\text{max}}$:

$$E_{\text{max}} = \max\!\left(0,\ \text{monthlyIncome} \times \frac{\text{maxFoirLimit}}{100} - \text{existingEmis}\right)$$

$$P_{\text{income}} = E_{\text{max}} \cdot \frac{(1 + r)^n - 1}{r(1 + r)^n}$$

### 4.3 DTI % and FOIR %

Both ratios measure total monthly debt obligations relative to gross/net monthly income, rounded to 2 decimal places (defaulting to `100.0%` if `monthlyIncome <= 0`):

$$\text{currentObligation\%} = \frac{\text{existingEmis}}{\text{monthlyIncome}} \times 100$$

$$\text{DTI\%} = \text{FOIR\%} = \frac{\text{existingEmis} + \text{estimatedMonthlyEmi}}{\text{monthlyIncome}} \times 100$$

| Loan Type | `MAX_FOIR_LIMITS` |
| :--- | :---: |
| `home` | `55%` |
| `personal` | `50%` |
| `business` | `55%` |

### 4.4 Loan-Specific Principal Caps & LTV %

Starting from `maxEligible = P_income`, product-specific ceilings are applied:

- **Home Loan (`ltvPercent` & 80% LTV cap):**
  $$\text{LTV\%} = \frac{\text{requestedAmount}}{\text{propertyValue}} \times 100, \qquad P_{\text{LTV}} = 0.80 \times \text{propertyValue}$$
  If `propertyValue` is provided and $P_{\text{LTV}} < \text{maxEligible}$, `maxEligible` is capped at $P_{\text{LTV}}$.
- **Business Loan (25% turnover cap):**
  If `annualTurnover > 0`, `maxEligible` is capped at $0.25 \times \text{annualTurnover}$. Vintage under `2` years appends a conditional flag and reason.
- **Personal Loan (unsecured ceiling):**
  `maxEligible` is capped at **₹50,00,000** (`PERSONAL_MAX_AMOUNT`).

### 4.5 Interest Rate Tier Matrix

| Loan Type | `PRIME_LOW` | `STANDARD` | `ELEVATED` |
| :--- | :--- | :--- | :--- |
| **Home** | **8.40%** *(income ≥ ₹1.5L or score ≥ 780)* | **8.85%** *(income ≥ ₹75k or score ≥ 720)* | **9.45%** *(fallback)* |
| **Personal** | **10.50%** *(income ≥ ₹1.5L or score ≥ 780)* | **12.75%** *(income ≥ ₹60k or score ≥ 720)* | **15.50%** *(fallback)* |
| **Business** | **11.25%** *(turnover ≥ ₹1Cr, income ≥ ₹2L, or score ≥ 780)* | **13.25%** *(turnover ≥ ₹25L, income ≥ ₹1L, or score ≥ 720)* | **15.75%** *(fallback)* |

*(Note: `creditScore` is optional in the request payload; Step 9 currently omits it and prices primarily using income and turnover.)*

### 4.6 Decision Tier Logic

The engine accumulates `hard_manual_flags` and `conditional_flags`:

| Factor | `MANUAL_REVIEW` (Hard Flag) | `CONDITIONAL` (Soft Flag) |
| :--- | :--- | :--- |
| **Monthly income** | `<= 0` | — |
| **Credit score** *(if provided)* | `< 650` | `650 – 719` |
| **Home Loan LTV %** | `> 90%` | `> 80%` and `<= 90%`, or `propertyValue` missing |
| **FOIR %** | `> maxFoirLimit + 10%` | `> maxFoirLimit` and `<= maxFoirLimit + 10%` |
| **Requested vs. max eligible** | `maxEligible <= 0` or `requested > 1.35 × maxEligible` | `requested > maxEligible` (up to `1.35×`) |
| **Business vintage** | — | `< 2 years` |
| **Rate tier** | — | `ELEVATED` tier triggers `CONDITIONAL` |

Final resolution order:
1. If `hard_manual_flags > 0` → **`MANUAL_REVIEW`**
2. Else if `conditional_flags > 0` or `rate_tier.tier == "ELEVATED"` → **`CONDITIONAL`**
3. Else → **`PRE_APPROVED`**

Every triggered and satisfied rule emits a human-readable message into `reasons[]`, which is displayed in Step 9 and embedded in the downloaded PDF letter.

---

## 5. Security & Data Handling Notes

### Client-Side Image Compression (Step 7)
- Accepted MIME types are restricted to `image/jpeg`, `image/png`, `image/webp`, and `application/pdf`, with a **15 MB** raw file ceiling.
- Raster images are compressed in-browser using `browser-image-compression` in a **Web Worker** (`maxSizeMB: 0.6`, `maxWidthOrHeight: 1600`) to keep main-thread UI responsive and minimize payload sizes before storage.
- If the compressed output is not smaller than the original, the original blob is retained.
- Original PDFs are stored by metadata only (no base64 PDF body is kept in form state) to avoid bloating `localStorage` and JSON draft payloads.

### KYC Masking & Re-Verification Guards
- **Aadhaar masking:** Both the backend (`kyc_service` / `main.py` → `XXXX-XXXX-1234`) and Step 9 UI/PDF (`maskAadhaar()` → `XXXX XXXX 1234`) mask the first 8 digits of the Aadhaar number when presenting verification status and summaries.
- **Tamper-evident reset:** Editing the PAN or Aadhaar input after verification immediately flips `panVerified` / `aadhaarVerified` back to `false` and clears verification details, forcing re-verification before Step 3 can pass validation.
- **E-signature storage:** Only the trimmed PNG data URL from the applicant's explicit **Save Signature** action is stored; empty canvases are rejected.

### CORS Configuration
- FastAPI applies `CORSMiddleware` using `CORS_ALLOW_ORIGINS` (comma-separated environment variable).
- When unset, origins default to the local Vite dev/preview hosts: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, and `http://127.0.0.1:4173`.
- Production deployments should set `CORS_ALLOW_ORIGINS` to the exact HTTPS frontend origin(s) and restrict allowed methods/headers as needed.

### Input Validation & Sanitization
- **Frontend:** Strict regexes and numeric bounds (`finite()`, `int()`, `min/max`) in Zod; uppercase/alphanumeric stripping on PAN and GSTIN; digit-only stripping (`slice(0, 12)`) on Aadhaar; `.trim()` across string fields.
- **Backend:** Pydantic v2 enforces types, literals, and numeric constraints (`gt=0`, `ge=6`, `le=360`, `credit_score` `300..900`, autocomplete `limit` `1..20`); `draft_id` path parameters are strictly parsed via `uuid.UUID()`.
- **SQL injection prevention:** All SQLite reads and writes use parameterized queries (`?` placeholders) exclusively; no string-interpolated SQL exists.
- **PDF text safety:** Step 9 replaces Unicode `₹` with ASCII `INR ` when rendering `jsPDF` Helvetica strings to prevent garbled glyph output.

### Production-Hardening Considerations
Because LoanFlow uses simulated KYC and an embedded SQLite store for demonstration/submission purposes, moving to live production lending should additionally introduce:
- Authentication/authorization (OAuth2/JWT) tied to `draft_id` ownership so drafts cannot be read by UUID possession alone.
- Encryption at rest (for PII such as full Aadhaar/PAN/income stored in `form_data`), tokenization of Aadhaar per UIDAI Vault regulations, and real NSDL/UIDAI/CIBIL API integrations behind server-side secrets.
- Server-side object storage (e.g., S3/GCS with pre-signed URLs and malware scanning) for uploaded KYC documents instead of inline base64 data URLs.
- Rate limiting, audit logging, HTTPS termination, and migration from SQLite to PostgreSQL for multi-instance horizontal scaling.
