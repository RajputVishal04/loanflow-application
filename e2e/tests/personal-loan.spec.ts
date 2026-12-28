import { expect, test } from '@playwright/test'

import {
  clearDraftState,
  clickContinue,
  fillStep2PersonalDetails,
  fillStep4WithAutocomplete,
  fillStep5Income,
  signAndAcceptStep8,
  uploadStep7Docs,
  verifyStep3Kyc,
} from './helpers'

test.describe('Personal Loan — Full 9-Step Flow', () => {
  test('validates fields, verifies KYC, compresses uploads, signs, and submits', async ({
    page,
  }) => {
    await clearDraftState(page)

    // Step 1: Verify empty/invalid amount blocks navigation
    await page.locator('#requestedAmount').fill('0')
    await clickContinue(page)
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Loan Selection' })).toBeVisible()

    // Select valid Personal Loan details
    await page.getByRole('button', { name: /Personal Loan/i }).click()
    await page.locator('#requestedAmount').fill('500000')
    await page.locator('#tenureMonths').fill('36')
    await clickContinue(page)

    // Step 2: Verify empty submission is blocked
    await expect(page.getByRole('heading', { name: 'Personal Details' })).toBeVisible()
    await clickContinue(page)
    await expect(page.getByText(/Enter your full name/i)).toBeVisible()
    await expect(page.getByText(/Email address is required/i)).toBeVisible()

    // Fill valid personal details
    await fillStep2PersonalDetails(page)
    await clickContinue(page)

    // Step 3: Verify failure states first
    await expect(page.getByRole('heading', { name: 'KYC Verification' })).toBeVisible()
    await page.locator('#panNumber').fill('ZZZZZ1234F')
    await page.getByRole('button', { name: 'Verify PAN' }).click()
    await expect(page.getByText(/PAN record is inactive|verification failed/i)).toBeVisible({
      timeout: 15_000,
    })

    await page.locator('#aadhaarNumber').fill('000012345678')
    await page.getByRole('button', { name: 'Verify Aadhaar' }).click()
    await expect(page.getByText(/e-KYC failed|could not be authenticated/i)).toBeVisible({
      timeout: 15_000,
    })

    // Cannot proceed past Step 3 while unverified
    await clickContinue(page)
    await expect(page.getByRole('heading', { name: 'KYC Verification' })).toBeVisible()

    // Now verify with valid PAN & Aadhaar
    await verifyStep3Kyc(page, 'ABCDE1234F', '123456789012')
    await clickContinue(page)

    // Step 4: Address Autocomplete
    await expect(page.getByRole('heading', { name: 'Address Details' })).toBeVisible()
    await fillStep4WithAutocomplete(page, 'Bengaluru')
    await expect(page.locator('#city')).toHaveValue('Bengaluru')
    await expect(page.locator('#state')).toHaveValue('Karnataka')
    await expect(page.locator('#pincode')).toHaveValue('560038')
    await clickContinue(page)

    // Step 5: Employment & Income
    await expect(page.getByRole('heading', { name: 'Employment & Income' })).toBeVisible()
    await fillStep5Income(page, '75000', '5000', '4')
    await clickContinue(page)

    // Step 6: Personal Loan specific fields
    await expect(page.getByRole('heading', { name: 'Loan-Specific Details' })).toBeVisible()
    await expect(page.getByText('Personal Loan Details')).toBeVisible()
    await page.locator('#loanPurpose').selectOption('medical')
    await page.locator('#employmentCategory').selectOption('private')
    await page.locator('#employerName').fill('Infosys Limited')
    await clickContinue(page)

    // Step 7: Document Upload (image compression + PDF card)
    await expect(page.getByRole('heading', { name: 'Document Upload' })).toBeVisible()
    await uploadStep7Docs(page)
    await expect(page.locator('img[alt="PAN Card preview"]')).toBeVisible()
    await clickContinue(page)

    // Step 8: E-Signature Canvas + Declaration
    await expect(page.getByRole('heading', { name: 'E-Signature' })).toBeVisible()
    await signAndAcceptStep8(page)
    await clickContinue(page)

    // Step 9: Pre-Approval Eligibility Dashboard & Submit
    await expect(page.getByRole('heading', { name: 'Review & Pre-Approval' })).toBeVisible()
    await expect(page.getByText(/PRE-APPROVED|CONDITIONAL APPROVAL|MANUAL REVIEW/)).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText('Est. Monthly EMI')).toBeVisible()
    await expect(page.getByText('DTI Ratio')).toBeVisible()
    await expect(page.getByText('FOIR', { exact: true })).toBeVisible()
    await expect(page.getByText('2 file(s)')).toBeVisible()

    // Submit Application
    await page.getByRole('button', { name: 'Submit Application' }).click()
    await expect(page.getByText('Application Submitted Successfully')).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByRole('button', { name: 'Submitted' })).toBeDisabled()
  })
})
