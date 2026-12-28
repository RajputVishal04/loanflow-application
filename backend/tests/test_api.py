"""Verification tests for LoanFlow FastAPI backend (Parts 3, 5, and 6)."""

from __future__ import annotations

import os
import sys
import tempfile
import time
import unittest
import uuid
from pathlib import Path

# Point tests to an isolated temporary SQLite database before importing main
_TMP_DIR = tempfile.TemporaryDirectory()
os.environ["LOAN_APP_DB_PATH"] = str(Path(_TMP_DIR.name) / "test_loan_applications.db")

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402


class LoanFlowBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._ctx = TestClient(main.app)
        cls.client = cls._ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._ctx.__exit__(None, None, None)
        _TMP_DIR.cleanup()

    # ------------------------------------------------------------------
    # System & CORS
    # ------------------------------------------------------------------

    def test_health_and_docs(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["database"], "connected")

        docs_resp = self.client.get("/docs")
        self.assertEqual(docs_resp.status_code, 200)

        openapi_resp = self.client.get("/openapi.json")
        self.assertEqual(openapi_resp.status_code, 200)
        paths = openapi_resp.json()["paths"]
        for expected in (
            "/api/kyc/verify-pan",
            "/api/kyc/verify-aadhaar",
            "/api/address/autocomplete",
            "/api/applications/{draft_id}",
            "/api/eligibility/calculate",
        ):
            self.assertIn(expected, paths)

    def test_cors_allows_vite_origins(self) -> None:
        for origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
            resp = self.client.options(
                "/api/health",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "GET",
                },
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.headers.get("access-control-allow-origin"), origin)

    # ------------------------------------------------------------------
    # Part 3: KYC & Address Autocomplete
    # ------------------------------------------------------------------

    def test_verify_pan_success_with_delay(self) -> None:
        start = time.monotonic()
        resp = self.client.post("/api/kyc/verify-pan", json={"pan": "abcde1234f"})
        elapsed = time.monotonic() - start
        self.assertEqual(resp.status_code, 200)
        self.assertGreaterEqual(elapsed, 1.1)
        data = resp.json()
        self.assertTrue(data["verified"])
        self.assertEqual(data["pan"], "ABCDE1234F")
        self.assertEqual(data["status"], "ACTIVE")
        self.assertTrue(data["holderName"])

    def test_verify_pan_failure_prefix(self) -> None:
        resp = self.client.post("/api/kyc/verify-pan", json={"pan": "ZZZZZ9999Z"})
        self.assertEqual(resp.status_code, 422)
        data = resp.json()
        self.assertFalse(data["verified"])
        self.assertEqual(data["error"], "PAN_VERIFICATION_FAILED")

    def test_verify_pan_invalid_format(self) -> None:
        resp = self.client.post("/api/kyc/verify-pan", json={"pan": "INVALID12"})
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(resp.json()["verified"])

    def test_verify_aadhaar_success_with_delay(self) -> None:
        start = time.monotonic()
        resp = self.client.post("/api/kyc/verify-aadhaar", json={"aadhaar": "4567 8901 2345"})
        elapsed = time.monotonic() - start
        self.assertEqual(resp.status_code, 200)
        self.assertGreaterEqual(elapsed, 1.1)
        data = resp.json()
        self.assertTrue(data["verified"])
        self.assertEqual(data["maskedNumber"], "XXXX-XXXX-2345")
        self.assertEqual(data["kycStatus"], "VERIFIED")

    def test_verify_aadhaar_failure_prefix(self) -> None:
        resp = self.client.post("/api/kyc/verify-aadhaar", json={"aadhaar": "000012345678"})
        self.assertEqual(resp.status_code, 422)
        data = resp.json()
        self.assertFalse(data["verified"])
        self.assertEqual(data["kycStatus"], "FAILED")

    def test_verify_aadhaar_invalid_format(self) -> None:
        resp = self.client.post("/api/kyc/verify-aadhaar", json={"aadhaar": "12345"})
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(resp.json()["verified"])

    def test_address_autocomplete(self) -> None:
        for city in ("Ahmedabad", "Mumbai", "Bengaluru", "Delhi", "Pune"):
            resp = self.client.get("/api/address/autocomplete", params={"q": city})
            self.assertEqual(resp.status_code, 200)
            suggestions = resp.json()["suggestions"]
            self.assertGreater(len(suggestions), 0, f"Expected suggestions for {city}")
            first = suggestions[0]
            for field in ("street", "city", "state", "pincode"):
                self.assertIn(field, first)
            self.assertEqual(len(first["pincode"]), 6)

        empty = self.client.get("/api/address/autocomplete", params={"q": "   "})
        self.assertEqual(empty.status_code, 200)
        self.assertEqual(empty.json()["suggestions"], [])

    # ------------------------------------------------------------------
    # Part 5: Draft Auto-Save & Resume
    # ------------------------------------------------------------------

    def test_application_draft_upsert_and_resume(self) -> None:
        draft_id = str(uuid.uuid4())

        # Initially missing
        missing = self.client.get(f"/api/applications/{draft_id}")
        self.assertEqual(missing.status_code, 404)

        # Create draft
        put_resp = self.client.put(
            f"/api/applications/{draft_id}",
            json={
                "current_step": 3,
                "form_data": {"fullName": "Priya Sharma", "loanType": "home"},
                "status": "DRAFT",
            },
        )
        self.assertEqual(put_resp.status_code, 200)
        put_data = put_resp.json()
        self.assertEqual(put_data["draft_id"], draft_id)
        self.assertIn("saved_at", put_data)

        # Resume draft
        get_resp = self.client.get(f"/api/applications/{draft_id}")
        self.assertEqual(get_resp.status_code, 200)
        saved = get_resp.json()
        self.assertEqual(saved["current_step"], 3)
        self.assertEqual(saved["status"], "DRAFT")
        self.assertEqual(saved["form_data"]["fullName"], "Priya Sharma")
        original_created_at = saved["created_at"]

        # Upsert to step 7 & SUBMITTED
        put_resp_2 = self.client.put(
            f"/api/applications/{draft_id}",
            json={
                "current_step": 7,
                "form_data": {"fullName": "Priya Sharma", "loanType": "home", "pan": "ABCDE1234F"},
                "status": "SUBMITTED",
            },
        )
        self.assertEqual(put_resp_2.status_code, 200)

        get_resp_2 = self.client.get(f"/api/applications/{draft_id}")
        self.assertEqual(get_resp_2.status_code, 200)
        updated = get_resp_2.json()
        self.assertEqual(updated["current_step"], 7)
        self.assertEqual(updated["status"], "SUBMITTED")
        self.assertEqual(updated["created_at"], original_created_at)
        self.assertEqual(updated["form_data"]["pan"], "ABCDE1234F")

        # Invalid UUID
        bad = self.client.get("/api/applications/not-a-uuid")
        self.assertEqual(bad.status_code, 400)

    # ------------------------------------------------------------------
    # Part 6: Loan Eligibility Engine
    # ------------------------------------------------------------------

    def test_eligibility_home_pre_approved_and_ltv_cap(self) -> None:
        resp = self.client.post(
            "/api/eligibility/calculate",
            json={
                "loanType": "home",
                "requestedAmount": 4_000_000,
                "tenureMonths": 240,
                "monthlyIncome": 200_000,
                "existingEmis": 10_000,
                "propertyValue": 6_000_000,
                "creditScore": 790,
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["decision"], "PRE_APPROVED")
        self.assertEqual(data["interestRateTier"]["tier"], "PRIME_LOW")
        self.assertAlmostEqual(data["ltvPercent"], 66.67, places=1)
        self.assertLessEqual(data["maxEligibleAmount"], 4_800_000)  # 80% of 6,000,000
        self.assertGreater(data["estimatedMonthlyEmi"], 0)
        self.assertGreater(len(data["reasons"]), 0)

    def test_eligibility_home_ltv_exceeded(self) -> None:
        resp = self.client.post(
            "/api/eligibility/calculate",
            json={
                "loan_type": "home",
                "requested_amount": 4_500_000,
                "tenure_months": 240,
                "monthly_income": 250_000,
                "existing_emis": 0,
                "property_value": 5_000_000,  # 90% LTV > 80% limit
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["maxEligibleAmount"], 4_000_000.0)
        self.assertEqual(data["ltvPercent"], 90.0)
        self.assertEqual(data["decision"], "CONDITIONAL")

    def test_eligibility_personal_high_foir_manual_review(self) -> None:
        resp = self.client.post(
            "/api/eligibility/calculate",
            json={
                "loanType": "personal",
                "requestedAmount": 1_500_000,
                "tenureMonths": 36,
                "monthlyIncome": 50_000,
                "existingEmis": 20_000,
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["decision"], "MANUAL_REVIEW")
        self.assertGreater(data["foirPercent"], 60.0)

    def test_eligibility_business_turnover_cap(self) -> None:
        resp = self.client.post(
            "/api/eligibility/calculate",
            json={
                "loanType": "business",
                "requestedAmount": 1_000_000,
                "tenureMonths": 48,
                "monthlyIncome": 300_000,
                "existingEmis": 15_000,
                "annualTurnover": 8_000_000,  # 25% cap = 2,000,000
                "businessVintageYears": 4,
            },
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["decision"], "PRE_APPROVED")
        self.assertLessEqual(data["maxEligibleAmount"], 2_000_000.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
