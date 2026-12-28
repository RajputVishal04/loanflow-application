"""FastAPI entry point for the LoanFlow API (Parts 1, 3, 5, and 6)."""

from __future__ import annotations

import asyncio
import os
import re
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from database import (
    check_db_health,
    get_application,
    get_db_path,
    init_db,
    upsert_application,
)
from schemas import (
    AadhaarVerifyRequest,
    AadhaarVerifyResponse,
    AddressAutocompleteResponse,
    ApplicationDetailResponse,
    ApplicationUpsertRequest,
    ApplicationUpsertResponse,
    EligibilityRequest,
    EligibilityResponse,
    PANVerifyRequest,
    PANVerifyResponse,
)
from services.eligibility_service import evaluate_eligibility
from services.kyc_service import (
    AADHAAR_REGEX,
    PAN_REGEX,
    resolve_pan_holder_name,
    search_addresses,
)

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


def _get_allowed_origins() -> list[str]:
    configured = os.getenv("CORS_ALLOW_ORIGINS", "")
    if not configured.strip():
        return DEFAULT_ALLOWED_ORIGINS
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


def _validate_uuid(draft_id: str) -> str:
    try:
        return str(uuid.UUID(draft_id))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "INVALID_DRAFT_ID",
                "message": "draft_id must be a valid UUID string.",
            },
        ) from exc


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Initialize SQLite storage on server startup."""
    init_db()
    yield


app = FastAPI(
    title="LoanFlow API",
    version="0.6.0",
    description=(
        "FastAPI + SQLite backend for LoanFlow: real-time KYC simulation & address "
        "autocomplete (Part 3), draft auto-save/resume (Part 5), and loan eligibility "
        "engine (Part 6)."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# System
# ---------------------------------------------------------------------------


@app.get("/api/health", tags=["system"])
def health_check() -> JSONResponse:
    """Return service and SQLite database readiness."""
    db_ok = check_db_health()
    payload = {
        "status": "ok" if db_ok else "degraded",
        "service": "loan-application-api",
        "version": app.version,
        "database": "connected" if db_ok else "unavailable",
        "database_file": get_db_path().name,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    code = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE
    return JSONResponse(content=payload, status_code=code)


# ---------------------------------------------------------------------------
# Part 3: KYC Verification Simulation & Address Autocomplete
# ---------------------------------------------------------------------------


@app.post(
    "/api/kyc/verify-pan",
    tags=["kyc"],
    response_model=PANVerifyResponse,
)
async def verify_pan(payload: PANVerifyRequest) -> JSONResponse | PANVerifyResponse:
    """Validate Indian PAN format, simulate NSDL latency, and return status."""
    normalized_pan = payload.pan.strip().upper()

    if not PAN_REGEX.match(normalized_pan):
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "verified": False,
                "pan": normalized_pan,
                "status": "INVALID",
                "error": "INVALID_PAN_FORMAT",
                "message": "Invalid PAN format. Expected 5 uppercase letters, 4 digits, and 1 letter (e.g. ABCDE1234F).",
            },
        )

    await asyncio.sleep(1.2)

    if normalized_pan.startswith("ZZZZZ"):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "verified": False,
                "pan": normalized_pan,
                "status": "INACTIVE",
                "error": "PAN_VERIFICATION_FAILED",
                "message": "NSDL verification failed: PAN record is inactive or could not be found.",
            },
        )

    return PANVerifyResponse(
        verified=True,
        pan=normalized_pan,
        holderName=resolve_pan_holder_name(normalized_pan, payload.applicant_name),
        status="ACTIVE",
        verifiedAt=datetime.now(timezone.utc).isoformat(),
    )


@app.post(
    "/api/kyc/verify-aadhaar",
    tags=["kyc"],
    response_model=AadhaarVerifyResponse,
)
async def verify_aadhaar(payload: AadhaarVerifyRequest) -> JSONResponse | AadhaarVerifyResponse:
    """Validate 12-digit Aadhaar format, simulate UIDAI latency, and return status."""
    cleaned_aadhaar = re.sub(r"[\s-]+", "", payload.aadhaar.strip())

    if not AADHAAR_REGEX.match(cleaned_aadhaar):
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "verified": False,
                "kycStatus": "FAILED",
                "error": "INVALID_AADHAAR_FORMAT",
                "message": "Invalid Aadhaar format. Expected exactly 12 numeric digits.",
            },
        )

    await asyncio.sleep(1.2)

    masked = f"XXXX-XXXX-{cleaned_aadhaar[-4:]}"

    if cleaned_aadhaar.startswith("0000"):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "verified": False,
                "maskedNumber": masked,
                "kycStatus": "FAILED",
                "error": "AADHAAR_VERIFICATION_FAILED",
                "message": "UIDAI e-KYC failed: Aadhaar number could not be authenticated.",
            },
        )

    return AadhaarVerifyResponse(
        verified=True,
        maskedNumber=masked,
        kycStatus="VERIFIED",
        verifiedAt=datetime.now(timezone.utc).isoformat(),
    )


@app.get(
    "/api/address/autocomplete",
    tags=["address"],
    response_model=AddressAutocompleteResponse,
)
def address_autocomplete(
    q: str = Query(default="", description="Search query for street, city, state, or pincode"),
    limit: int = Query(default=8, ge=1, le=20),
) -> AddressAutocompleteResponse:
    """Return realistic Indian address suggestions matching the query."""
    suggestions = search_addresses(q, limit=limit)
    return AddressAutocompleteResponse(query=q, suggestions=suggestions)


# ---------------------------------------------------------------------------
# Part 5: Draft Auto-Save & Resume (SQLite)
# ---------------------------------------------------------------------------


@app.put(
    "/api/applications/{draft_id}",
    tags=["applications"],
    response_model=ApplicationUpsertResponse,
)
def save_application_draft(
    draft_id: str,
    payload: ApplicationUpsertRequest,
) -> ApplicationUpsertResponse:
    """Upsert a loan application draft in SQLite."""
    normalized_id = _validate_uuid(draft_id)
    saved = upsert_application(
        draft_id=normalized_id,
        current_step=payload.current_step,
        form_data=payload.form_data,
        status=payload.status,
    )
    return ApplicationUpsertResponse(**saved)


@app.get(
    "/api/applications/{draft_id}",
    tags=["applications"],
    response_model=ApplicationDetailResponse,
)
def fetch_application_draft(draft_id: str) -> ApplicationDetailResponse:
    """Fetch a saved loan application draft for resuming."""
    normalized_id = _validate_uuid(draft_id)
    record = get_application(normalized_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "DRAFT_NOT_FOUND",
                "message": f"No application draft found for id '{normalized_id}'.",
            },
        )
    return ApplicationDetailResponse(**record)


# ---------------------------------------------------------------------------
# Part 6: Loan Eligibility Engine
# ---------------------------------------------------------------------------


@app.post(
    "/api/eligibility/calculate",
    tags=["eligibility"],
    response_model=EligibilityResponse,
)
def calculate_eligibility(payload: EligibilityRequest) -> EligibilityResponse:
    """Calculate DTI, FOIR, interest rate tier, EMI, max eligible amount, and decision."""
    return evaluate_eligibility(payload)
