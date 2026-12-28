"""Pydantic models for LoanFlow API endpoints."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Part 3: KYC Verification & Address Autocomplete
# ---------------------------------------------------------------------------


class PANVerifyRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pan: str = Field(..., description="10-character Indian PAN (e.g. ABCDE1234F)")
    applicant_name: str | None = Field(
        default=None,
        validation_alias=AliasChoices("applicantName", "applicant_name"),
        description="Optional applicant full name for simulated NSDL match",
    )


class PANVerifyResponse(BaseModel):
    verified: bool
    pan: str
    holderName: str
    status: str
    verifiedAt: str


class AadhaarVerifyRequest(BaseModel):
    aadhaar: str = Field(..., description="12-digit Indian Aadhaar number")


class AadhaarVerifyResponse(BaseModel):
    verified: bool
    maskedNumber: str
    kycStatus: str
    verifiedAt: str


class AddressSuggestion(BaseModel):
    id: str
    label: str
    street: str
    city: str
    state: str
    pincode: str


class AddressAutocompleteResponse(BaseModel):
    query: str
    suggestions: list[AddressSuggestion]


# ---------------------------------------------------------------------------
# Part 5: Draft Auto-Save & Resume
# ---------------------------------------------------------------------------


class ApplicationUpsertRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    current_step: int = Field(
        default=1,
        ge=1,
        le=9,
        validation_alias=AliasChoices("current_step", "currentStep"),
    )
    form_data: dict[str, Any] = Field(
        default_factory=dict,
        validation_alias=AliasChoices("form_data", "formData"),
    )
    status: Literal["DRAFT", "SUBMITTED"] = Field(default="DRAFT")


class ApplicationUpsertResponse(BaseModel):
    draft_id: str
    current_step: int
    status: Literal["DRAFT", "SUBMITTED"]
    saved_at: str


class ApplicationDetailResponse(BaseModel):
    draft_id: str
    current_step: int
    form_data: dict[str, Any]
    status: Literal["DRAFT", "SUBMITTED"]
    created_at: str
    updated_at: str


# ---------------------------------------------------------------------------
# Part 6: Loan Eligibility Engine
# ---------------------------------------------------------------------------


class EligibilityRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    loan_type: Literal["personal", "home", "business"] = Field(
        ...,
        validation_alias=AliasChoices("loanType", "loan_type"),
    )
    requested_amount: float = Field(
        ...,
        gt=0,
        validation_alias=AliasChoices("requestedAmount", "requested_amount"),
    )
    tenure_months: int = Field(
        ...,
        ge=6,
        le=360,
        validation_alias=AliasChoices("tenureMonths", "tenure_months", "tenure"),
    )
    monthly_income: float = Field(
        ...,
        ge=0,
        validation_alias=AliasChoices("monthlyIncome", "monthly_income"),
    )
    existing_emis: float = Field(
        default=0.0,
        ge=0,
        validation_alias=AliasChoices("existingEmis", "existing_emis"),
    )
    property_value: float | None = Field(
        default=None,
        gt=0,
        validation_alias=AliasChoices("propertyValue", "property_value"),
    )
    annual_turnover: float | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("annualTurnover", "annual_turnover"),
    )
    credit_score: int | None = Field(
        default=None,
        ge=300,
        le=900,
        validation_alias=AliasChoices("creditScore", "credit_score"),
    )
    business_vintage_years: float | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("businessVintageYears", "business_vintage_years"),
    )


class InterestRateTier(BaseModel):
    tier: Literal["PRIME_LOW", "STANDARD", "ELEVATED"]
    label: str
    annualRate: float


class EligibilityResponse(BaseModel):
    loanType: Literal["personal", "home", "business"]
    requestedAmount: float
    tenureMonths: int
    dtiPercent: float
    foirPercent: float
    currentObligationPercent: float
    interestRate: float
    interestRateTier: InterestRateTier
    estimatedMonthlyEmi: float
    totalInterest: float
    totalPayable: float
    maxEligibleAmount: float
    ltvPercent: float | None = None
    maxLtvPercent: float | None = None
    decision: Literal["PRE_APPROVED", "CONDITIONAL", "MANUAL_REVIEW"]
    reasons: list[str]
