# LoanFlow — 9-Step Production-Grade Loan Application Platform

**LoanFlow** is a full-stack, multi-step digital loan origination platform built for **Indian lending workflows** (Personal, Home, and Business loans). It combines a responsive React 19 + TypeScript frontend with a FastAPI + SQLite backend, featuring dynamic schema branching, simulated regulatory KYC verification, debounced dual-layer draft persistence, client-side document compression, digital e-signatures, a deterministic loan eligibility engine, and client-side PDF pre-approval letter generation.

---

## Project Overview

LoanFlow guides applicants through **9 gated steps** with real-time validation, contextual financial feedback, and fault-tolerant save/resume:

1. **Loan Selection** — Choose Personal, Home, or Business loan, adjust requested amount (numeric input + slider), choose repayment tenure, and view an indicative reducing-balance EMI snapshot.
2. **Personal Details** — Capture legal name (matching PAN), email, Indian mobile number (`^[6-9]\d{9}$`), date of birth (18–75 age check), and marital status.
3. **KYC Verification** — Format-checked PAN and Aadhaar inputs with real-time simulated NSDL / UIDAI verification APIs (1.2s realistic latency), auto-reset on edit, and masked Aadhaar display.
4. **Address Details** — Debounced Indian address autocomplete backed by FastAPI (street, city, state, or 6-digit PIN code), auto-filling address fields with manual override support and residence type.
5. **Employment & Income** — Employment classification, monthly net income, existing monthly EMIs (capped against 60% of income), and work/business experience.
6. **Loan-Specific Details** — Dynamically branched form powered by `z.discriminatedUnion("loanType", [...])`:
   - *Personal:* loan purpose, employer name, employment category.
   - *Home:* property type, valuation, down payment, builder/seller name, city, and live LTV % meter.
   - *Business:* legal name, entity type, 15-character GSTIN, business vintage, and annual turnover.
7. **Document Upload** — Loan-type-specific required/optional document checklist with drag-and-drop uploads, 15 MB raw ceiling, JPG/PNG/WebP/PDF support, and **client-side image compression** (Web Worker) with before/after telemetry.
8. **E-Signature** — Responsive HTML5 signature canvas (`react-signature-canvas`) exporting a trimmed PNG data URL, captured preview card, and mandatory borrower declaration consent.
9. **Review & Pre-Approval** — Full application summary, surfaced cross-step Zod policy issues, real-time server-side eligibility assessment (`PRE_APPROVED`, `CONDITIONAL`, or `MANUAL_REVIEW`), **jsPDF Pre-Approval Letter download**, and final submission (`DRAFT` → `SUBMITTED`).

---

## Feature Checklist (Parts 1–7)

| Part | Scope | Key Features Implemented | Primary Files | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Part 1** | Foundation & Core Steps (1–5) | Monorepo (`frontend/`, `backend/`, `e2e/`), 9-step registry, gated sidebar & mobile steppers, master Zod schema, Zustand workflow store, `<FormProvider>` with per-step `trigger()`, interactive Steps 1–5, FastAPI + SQLite health endpoint | `frontend/src/config/steps.ts`, `frontend/src/store/useLoanStore.ts`, `frontend/src/components/LoanApplicationShell.tsx`, `backend/main.py` | ✅ Done |
| **Part 2** | Conditional Loan Branching (Step 6) | `z.discriminatedUnion("loanType", [...])` for `personal`, `home`, and `business` branches; GSTIN validation; live Home Loan LTV % progress card; cross-step `.superRefine()` rules; error cleanup on loan-type switch | `frontend/src/schemas/loanSchema.ts`, `frontend/src/components/steps/Step6LoanSpecificDetails.tsx` | ✅ Done |
| **Part 3** | KYC Simulation & Address Autocomplete | `POST /api/kyc/verify-pan` (NSDL simulation, 1.2s delay, deterministic holder name), `POST /api/kyc/verify-aadhaar` (UIDAI simulation, 1.2s delay, masked response), `GET /api/address/autocomplete` (26 curated Indian addresses across major cities), debounced UI lookup (300 ms) | `backend/services/kyc_service.py`, `frontend/src/components/steps/Step3KycVerification.tsx`, `frontend/src/components/steps/Step4AddressDetails.tsx` | ✅ Done |
| **Part 4** | Document Upload & E-Signature (Steps 7–8) | Dynamic document checklist by loan type, drag-and-drop & file browser, `browser-image-compression` (max 0.6 MB / 1600 px, Web Worker), compression savings badge, `ResizeObserver`-backed responsive `SignatureCanvas`, trimmed PNG preview, terms consent | `frontend/src/components/steps/Step7DocumentUpload.tsx`, `frontend/src/components/steps/Step8ESignature.tsx` | ✅ Done |
| **Part 5** | Auto-Save & Draft Resume Lifecycle | UUID draft ID in `localStorage`, 1500 ms debounced sync to `localStorage` + `PUT /api/applications/{draft_id}` (SQLite WAL mode), step-change auto-save, startup resume detection banner (backend-first with `localStorage` fallback), live save status indicator | `frontend/src/components/LoanApplicationShell.tsx`, `backend/database.py`, `backend/main.py` | ✅ Done |
| **Part 6** | Eligibility Engine & Review Letter (Step 9) | `POST /api/eligibility/calculate` computing reducing-balance EMI, DTI %, FOIR %, LTV % cap, business turnover cap, tiered APR pricing, `PRE_APPROVED` / `CONDITIONAL` / `MANUAL_REVIEW` decision, underwriting reason bullets, downloadable `jsPDF` letter with embedded e-signature, `SUBMITTED` lock state | `backend/services/eligibility_service.py`, `frontend/src/components/steps/Step9ReviewPreApproval.tsx` | ✅ Done |
| **Part 7** | Testing & QA Setup | Backend API verification suite (12 `unittest` cases covering health, CORS, KYC, autocomplete, draft upsert/resume, eligibility tiers) and Playwright E2E workspace configuration + sample upload fixtures (`sample-pan.png`, `sample-doc.pdf`) | `backend/tests/test_api.py`, `e2e/playwright.config.ts`, `e2e/package.json`, `e2e/fixtures/` | ⚠️ Backend complete; E2E scaffolded* |

*\*Note: `e2e/` is configured with `@playwright/test`, `playwright.config.ts` (`testDir: './tests'`), and upload fixtures (`e2e/fixtures/sample-pan.png`, `e2e/fixtures/sample-doc.pdf`). Spec files under `e2e/tests/` are not yet included in this repository snapshot.*

---

## Tech Stack

| Layer | Technology | Version / Notes |
| :--- | :--- | :--- |
| **Frontend** | React, TypeScript, Vite | React `^19.3.1`, TypeScript `~7.1.2`, Vite `^8.4.5` |
| **Styling & UI** | Tailwind CSS v4, Lucide React | `@tailwindcss/vite` `^4.3.5`, `lucide-react` `^1.96.0` |
| **State Management** | Zustand | `zustand` `^5.1.1` (navigation, completion tracking, draft/save status) |
| **Forms & Client UX** | React Hook Form, `browser-image-compression`, `react-signature-canvas`, `jspdf` | RHF `^7.94.0`, compression `^2.0.2`, signature pad `^1.1.0-alpha.2`, jsPDF `^4.2.1` |
| **Backend** | Python, FastAPI, Uvicorn | FastAPI `>=0.115.0`, Uvicorn `[standard]` `>=0.32.0` |
| **Database** | SQLite 3 (WAL mode) | Python stdlib `sqlite3`, default file `backend/data/loan_applications.db` |
| **Validation** | Zod + `@hookform/resolvers` (Frontend), Pydantic v2 (Backend) | Zod `^4.6.7`, `@hookform/resolvers` `^7.0.37`, Pydantic `>=2.9.0` |
| **Testing** | Python `unittest` + FastAPI `TestClient`, Playwright | `@playwright/test` `^1.66.1` (Chromium, 1280×800), Oxlint (`oxlint` `^1.98.0`) |

---

## Repository Structure

```text
loan application/
├── backend/
│   ├── data/                      # Runtime SQLite database (gitignored)
│   ├── services/
│   │   ├── eligibility_service.py # EMI, DTI, FOIR, LTV, rate tiers & decision engine
│   │   └── kyc_service.py         # PAN/Aadhaar regexes, holder names, Indian addresses
│   ├── tests/
│   │   └── test_api.py            # FastAPI TestClient integration suite
│   ├── .env.example               # Backend environment template
│   ├── database.py                # SQLite schema initialization & CRUD helpers
│   ├── main.py                    # FastAPI app, CORS, routes, lifespan hook
│   ├── requirements.txt           # Python dependencies
│   └── schemas.py                 # Pydantic v2 request/response models
├── e2e/
│   ├── fixtures/                  # Sample PNG & PDF files for upload testing
│   ├── package.json               # Playwright scripts & devDependencies
│   └── playwright.config.ts       # Playwright Chromium configuration
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/            # SidebarStepper, MobileProgressHeader
│   │   │   ├── steps/             # Step1..Step9 components (+ StepPlaceholders)
│   │   │   ├── ui/                # FormField, SelectInput, TextInput
│   │   │   └── LoanApplicationShell.tsx
│   │   ├── config/steps.ts        # 9-step registry & field mapping helper
│   │   ├── constants/loanOptions.ts
│   │   ├── lib/api.ts             # Typed fetch wrapper & API client
│   │   ├── schemas/loanSchema.ts  # Master Zod schema, discriminated union, superRefine
│   │   └── store/useLoanStore.ts  # Zustand store & localStorage draft ID helpers
│   ├── .env.example               # Frontend environment template
│   ├── package.json
│   └── vite.config.ts             # Vite dev server (port 5173) & /api proxy
├── ARCHITECTURE.md                # Deep-dive system design & formulas
└── README.md                      # This document
```

---

## Quick-Start Setup

### Prerequisites

- **Node.js** `>= 20.x` and **npm** `>= 10.x`
- **Python** `>= 3.11` with `venv` support
- *(Optional)* Chromium browser binaries for Playwright E2E testing

### 1. Environment Variables

Copy the provided templates before running either service:

**Backend (`backend/.env`):**
```bash
# macOS / Linux
cp backend/.env.example backend/.env

# Windows (PowerShell)
Copy-Item backend\.env.example backend\.env
```

**Frontend (`frontend/.env`):**
```bash
# macOS / Linux
cp frontend/.env.example frontend/.env

# Windows (PowerShell)
Copy-Item frontend\.env.example frontend\.env
```

| Variable | Location | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `frontend/.env` | `http://127.0.0.1:8000` | Base URL for backend API requests from `src/lib/api.ts`. |
| `CORS_ALLOW_ORIGINS` | `backend/.env` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Comma-separated list of origins permitted by FastAPI CORS middleware. |
| `LOAN_APP_DB_PATH` | `backend/.env` | `backend/data/loan_applications.db` | Optional override for the SQLite database file location. |

### 2. Backend Setup (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv

# Activate virtual environment:
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Windows (CMD):
.venv\Scripts\activate.bat
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000 --env-file .env
```

> **Note:** SQLite tables (`applications`, `app_metadata`) are created automatically on server startup via FastAPI's `lifespan` handler (`init_db()`).
> Omit `--env-file .env` if you haven't created `backend/.env`; built-in defaults will apply.

Verify the backend:
- Health check: `http://127.0.0.1:8000/api/health`
- Interactive Swagger UI: `http://127.0.0.1:8000/docs`
- OpenAPI schema: `http://127.0.0.1:8000/openapi.json`

### 3. Frontend Setup (Vite + React)

Open a new terminal window:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite also configures a `/api` dev proxy targeting `http://127.0.0.1:8000`.

Available frontend scripts:
- `npm run dev` — Start Vite development server (`:5173`).
- `npm run build` — Type-check (`tsc -b`) and create production bundle in `frontend/dist/`.
- `npm run preview` — Preview the production build locally (`:4173`).
- `npm run lint` — Run Oxlint checks.

### 4. Running Tests

#### Backend Integration Tests (`unittest`)
From the `backend/` directory (with `.venv` activated):

```bash
python -m unittest discover -s tests -v
```

Tests automatically use an isolated temporary SQLite database via `LOAN_APP_DB_PATH` so local draft data is untouched.

#### Playwright E2E Tests
With both backend (`:8000`) and frontend (`:5173`) running:

```bash
cd e2e
npm install
npx playwright install chromium

# Run test suite
npm test

# Interactive UI mode or headed browser
npm run test:ui
npm run test:headed

# View HTML report
npm run report
```

> **Heads-up:** `e2e/playwright.config.ts` targets `http://127.0.0.1:5173` and looks for spec files in `e2e/tests/`. Add `.spec.ts` files under `e2e/tests/` if running E2E specs against this snapshot.

---

## API Endpoints Reference

All JSON bodies use `application/json`. Backend Pydantic models accept both `camelCase` and `snake_case` request aliases where noted.

| Method | Endpoint | Description | Request Body / Query Params | Success Response | Error Codes |
| :---: | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service and SQLite database readiness probe. | — | `200 OK`: `{ status, service, version, database, database_file, timestamp }` | `503` if SQLite unavailable |
| `POST` | `/api/kyc/verify-pan` | Validates PAN format (`^[A-Z]{5}[0-9]{4}[A-Z]$`), simulates 1.2s NSDL latency, returns deterministic holder name. | `{ pan: string, applicantName?: string }` *(alias: `applicant_name`)* | `200 OK`: `{ verified: true, pan, holderName, status: "ACTIVE", verifiedAt }` | `400` invalid format (`INVALID_PAN_FORMAT`), `422` inactive/failed (`PAN_VERIFICATION_FAILED` for `ZZZZZ*`) |
| `POST` | `/api/kyc/verify-aadhaar` | Validates 12-digit Aadhaar (strips spaces/hyphens), simulates 1.2s UIDAI latency, returns masked UID. | `{ aadhaar: string }` | `200 OK`: `{ verified: true, maskedNumber: "XXXX-XXXX-1234", kycStatus: "VERIFIED", verifiedAt }` | `400` invalid format (`INVALID_AADHAAR_FORMAT`), `422` failed e-KYC (`AADHAAR_VERIFICATION_FAILED` for `0000*`) |
| `GET` | `/api/address/autocomplete` | Token-matched search across curated Indian street, city, state, and PIN code records. | Query: `q` (string, default `""`), `limit` (int, `1..20`, default `8`) | `200 OK`: `{ query, suggestions: [{ id, label, street, city, state, pincode }] }` | `422` if `limit` out of range |
| `PUT` | `/api/applications/{draft_id}` | Upserts an application draft or final submission in SQLite. | Path: UUID `draft_id`. Body: `{ current_step: 1..9, form_data: object, status?: "DRAFT" \| "SUBMITTED" }` *(aliases: `currentStep`, `formData`)* | `200 OK`: `{ draft_id, current_step, status, saved_at }` | `400` invalid UUID (`INVALID_DRAFT_ID`), `422` schema error |
| `GET` | `/api/applications/{draft_id}` | Retrieves a persisted application draft for session resumption. | Path: UUID `draft_id` | `200 OK`: `{ draft_id, current_step, form_data, status, created_at, updated_at }` | `400` invalid UUID (`INVALID_DRAFT_ID`), `404` missing draft (`DRAFT_NOT_FOUND`) |
| `POST` | `/api/eligibility/calculate` | Evaluates reducing-balance EMI, DTI %, FOIR %, LTV % cap, APR tier, max eligible amount, and underwriting decision. | `{ loanType, requestedAmount, tenureMonths, monthlyIncome, existingEmis?, propertyValue?, annualTurnover?, creditScore?, businessVintageYears? }` *(accepts `snake_case` too)* | `200 OK`: `{ loanType, requestedAmount, tenureMonths, dtiPercent, foirPercent, currentObligationPercent, interestRate, interestRateTier, estimatedMonthlyEmi, totalInterest, totalPayable, maxEligibleAmount, ltvPercent, maxLtvPercent, decision, reasons }` | `422` invalid input bounds |

### Simulated KYC Test Values

| Check | Passing Example | Failing Example (`422`) | Format Error (`400`) |
| :--- | :--- | :--- | :--- |
| **PAN** | `ABCDE1234F` | `ZZZZZ9999Z` *(prefix `ZZZZZ`)* | `INVALID12` |
| **Aadhaar** | `456789012345` | `000012345678` *(prefix `0000`)* | `12345` |

---

## Documentation Index

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — System architecture diagrams, state/validation design, auto-save & resume lifecycle, loan eligibility formulas, and security/data-handling notes.
- **`frontend/.env.example`** — Vite frontend environment template.
- **`backend/.env.example`** — FastAPI backend environment template.

---

*Prepared for submission to **Zetheta**.*
