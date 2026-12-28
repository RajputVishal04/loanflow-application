"""Loan eligibility calculation engine (Part 6)."""

from __future__ import annotations

from schemas import EligibilityRequest, EligibilityResponse, InterestRateTier

MAX_FOIR_LIMITS: dict[str, float] = {
    "home": 55.0,
    "personal": 50.0,
    "business": 55.0,
}

HOME_MAX_LTV_PERCENT = 80.0
PERSONAL_MAX_AMOUNT = 5_000_000.0  # ₹50 Lakh unsecured cap


def calculate_monthly_emi(principal: float, annual_rate_percent: float, tenure_months: int) -> float:
    """Standard reducing-balance EMI formula."""
    if principal <= 0 or tenure_months <= 0:
        return 0.0
    monthly_rate = annual_rate_percent / (12 * 100)
    if monthly_rate == 0:
        return principal / tenure_months
    factor = (1 + monthly_rate) ** tenure_months
    return principal * (monthly_rate * factor) / (factor - 1)


def calculate_max_principal(monthly_emi: float, annual_rate_percent: float, tenure_months: int) -> float:
    """Inverse reducing-balance formula: max loan principal for an affordable EMI."""
    if monthly_emi <= 0 or tenure_months <= 0:
        return 0.0
    monthly_rate = annual_rate_percent / (12 * 100)
    if monthly_rate == 0:
        return monthly_emi * tenure_months
    factor = (1 + monthly_rate) ** tenure_months
    return monthly_emi * (factor - 1) / (monthly_rate * factor)


def determine_interest_rate_tier(req: EligibilityRequest) -> InterestRateTier:
    """Select an annual interest rate tier based on loan type, income, turnover, and score."""
    score = req.credit_score
    income = req.monthly_income
    turnover = req.annual_turnover or 0.0

    if req.loan_type == "home":
        if income >= 150_000 or (score is not None and score >= 780):
            return InterestRateTier(tier="PRIME_LOW", label="Prime Low (Home)", annualRate=8.40)
        if income >= 75_000 or (score is not None and score >= 720):
            return InterestRateTier(tier="STANDARD", label="Standard (Home)", annualRate=8.85)
        return InterestRateTier(tier="ELEVATED", label="Elevated Risk (Home)", annualRate=9.45)

    if req.loan_type == "business":
        if turnover >= 10_000_000 or income >= 200_000 or (score is not None and score >= 780):
            return InterestRateTier(tier="PRIME_LOW", label="Prime Business", annualRate=11.25)
        if turnover >= 2_500_000 or income >= 100_000 or (score is not None and score >= 720):
            return InterestRateTier(tier="STANDARD", label="Standard Business", annualRate=13.25)
        return InterestRateTier(tier="ELEVATED", label="Growth / Elevated (Business)", annualRate=15.75)

    # Personal loan
    if income >= 150_000 or (score is not None and score >= 780):
        return InterestRateTier(tier="PRIME_LOW", label="Prime Unsecured", annualRate=10.50)
    if income >= 60_000 or (score is not None and score >= 720):
        return InterestRateTier(tier="STANDARD", label="Standard Unsecured", annualRate=12.75)
    return InterestRateTier(tier="ELEVATED", label="Elevated Risk (Personal)", annualRate=15.50)


def evaluate_eligibility(req: EligibilityRequest) -> EligibilityResponse:
    """Compute DTI, FOIR, rate tier, EMI, max eligible amount, and credit decision."""
    rate_tier = determine_interest_rate_tier(req)
    annual_rate = rate_tier.annualRate
    max_foir_limit = MAX_FOIR_LIMITS[req.loan_type]

    estimated_emi = calculate_monthly_emi(req.requested_amount, annual_rate, req.tenure_months)
    total_payable = estimated_emi * req.tenure_months
    total_interest = max(0.0, total_payable - req.requested_amount)

    if req.monthly_income > 0:
        current_obligation_pct = (req.existing_emis / req.monthly_income) * 100.0
        total_obligation_pct = ((req.existing_emis + estimated_emi) / req.monthly_income) * 100.0
    else:
        current_obligation_pct = 100.0
        total_obligation_pct = 100.0

    # DTI and FOIR (both expressed as percentages rounded to 2 decimal places)
    dti_percent = round(total_obligation_pct, 2)
    foir_percent = round(total_obligation_pct, 2)

    affordable_emi = max(0.0, (req.monthly_income * (max_foir_limit / 100.0)) - req.existing_emis)
    income_max_amount = calculate_max_principal(affordable_emi, annual_rate, req.tenure_months)

    reasons: list[str] = []
    ltv_percent: float | None = None
    max_ltv_percent: float | None = None
    max_eligible = income_max_amount

    # Loan-specific caps
    if req.loan_type == "home":
        max_ltv_percent = HOME_MAX_LTV_PERCENT
        if req.property_value is not None and req.property_value > 0:
            ltv_percent = round((req.requested_amount / req.property_value) * 100.0, 2)
            ltv_cap = req.property_value * (HOME_MAX_LTV_PERCENT / 100.0)
            if ltv_cap < max_eligible:
                max_eligible = ltv_cap
                reasons.append(
                    f"Maximum eligible amount capped at 80% LTV of property value "
                    f"(₹{ltv_cap:,.0f})."
                )
        else:
            reasons.append("Property value was not provided; LTV limit (80%) could not be verified.")

    elif req.loan_type == "business":
        if req.annual_turnover is not None and req.annual_turnover > 0:
            turnover_cap = req.annual_turnover * 0.25
            if turnover_cap < max_eligible:
                max_eligible = turnover_cap
                reasons.append(
                    f"Maximum eligible amount capped at 25% of annual turnover "
                    f"(₹{turnover_cap:,.0f})."
                )
        if req.business_vintage_years is not None and req.business_vintage_years < 2:
            reasons.append(
                f"Business vintage ({req.business_vintage_years:.1f} years) is below the preferred 2-year threshold."
            )

    elif req.loan_type == "personal":
        if max_eligible > PERSONAL_MAX_AMOUNT:
            max_eligible = PERSONAL_MAX_AMOUNT
            reasons.append(
                f"Unsecured personal loans are capped at ₹{PERSONAL_MAX_AMOUNT:,.0f}."
            )

    max_eligible = round(max(0.0, max_eligible), 2)

    # Decision evaluation
    hard_manual_flags = 0
    conditional_flags = 0

    if req.monthly_income <= 0:
        hard_manual_flags += 1
        reasons.append("Monthly income must be greater than zero to establish repayment capacity.")

    if req.credit_score is not None:
        if req.credit_score < 650:
            hard_manual_flags += 1
            reasons.append(f"Credit score ({req.credit_score}) is below the minimum 650 threshold.")
        elif req.credit_score < 720:
            conditional_flags += 1
            reasons.append(f"Credit score ({req.credit_score}) falls in the conditional review band (650–719).")
        else:
            reasons.append(f"Strong credit score ({req.credit_score}) supports favorable pricing.")

    if ltv_percent is not None:
        if ltv_percent > 90.0:
            hard_manual_flags += 1
            reasons.append(f"Loan-to-Value ratio ({ltv_percent:.2f}%) significantly exceeds the 80% policy limit.")
        elif ltv_percent > HOME_MAX_LTV_PERCENT:
            conditional_flags += 1
            reasons.append(
                f"Loan-to-Value ratio ({ltv_percent:.2f}%) exceeds 80%; increase down payment or reduce amount."
            )
        else:
            reasons.append(f"Loan-to-Value ratio ({ltv_percent:.2f}%) is within the 80% policy limit.")

    if foir_percent > max_foir_limit + 10.0:
        hard_manual_flags += 1
        reasons.append(
            f"Projected FOIR ({foir_percent:.2f}%) severely exceeds the {max_foir_limit:.0f}% guideline for {req.loan_type} loans."
        )
    elif foir_percent > max_foir_limit:
        conditional_flags += 1
        reasons.append(
            f"Projected FOIR ({foir_percent:.2f}%) is above the {max_foir_limit:.0f}% threshold; consider longer tenure or lower amount."
        )
    else:
        reasons.append(
            f"Projected FOIR ({foir_percent:.2f}%) is comfortably within the {max_foir_limit:.0f}% limit."
        )

    if max_eligible <= 0 or req.requested_amount > max_eligible * 1.35:
        hard_manual_flags += 1
        reasons.append(
            f"Requested amount (₹{req.requested_amount:,.0f}) far exceeds estimated max eligibility (₹{max_eligible:,.0f})."
        )
    elif req.requested_amount > max_eligible:
        conditional_flags += 1
        reasons.append(
            f"Requested amount (₹{req.requested_amount:,.0f}) exceeds max eligible amount (₹{max_eligible:,.0f})."
        )
    else:
        reasons.append(
            f"Requested amount (₹{req.requested_amount:,.0f}) is within your maximum eligible limit (₹{max_eligible:,.0f})."
        )

    if req.loan_type == "home" and req.property_value is None:
        conditional_flags += 1

    if req.loan_type == "business" and req.business_vintage_years is not None and req.business_vintage_years < 2:
        conditional_flags += 1

    if hard_manual_flags > 0:
        decision = "MANUAL_REVIEW"
    elif conditional_flags > 0 or rate_tier.tier == "ELEVATED":
        decision = "CONDITIONAL"
    else:
        decision = "PRE_APPROVED"

    return EligibilityResponse(
        loanType=req.loan_type,
        requestedAmount=round(req.requested_amount, 2),
        tenureMonths=req.tenure_months,
        dtiPercent=dti_percent,
        foirPercent=foir_percent,
        currentObligationPercent=round(current_obligation_pct, 2),
        interestRate=annual_rate,
        interestRateTier=rate_tier,
        estimatedMonthlyEmi=round(estimated_emi, 2),
        totalInterest=round(total_interest, 2),
        totalPayable=round(total_payable, 2),
        maxEligibleAmount=max_eligible,
        ltvPercent=ltv_percent,
        maxLtvPercent=max_ltv_percent,
        decision=decision,
        reasons=reasons,
    )
