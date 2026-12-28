import { expect, test } from '@playwright/test'

import {
  clearDraftState,
  clickContinue,
  fillStep2PersonalDetails,
  fillStep4WithAutocomplete,
  fillStep5Income,
  signAndAcceptStep8,
  verifyStep3Kyc,
} from './helpers'

test.describe('Business Loan — Full 9-Step Flow', () => {
  test('validates business fields with GSTIN and reaches Step 9 Pre-Approval', async ({
    page,
  }) => {
    await clearDraftState(page)

    // Step 1: Business Loan
    await page.getByRole('button', { name: /Business Loan/i }).click()
    await page.locator('#requestedAmount').fill('2000000')
    await page.locator('#tenureMonths').fill('48')
    await clickContinue(page)

    // Step 2: Personal Details
    await fillStep2PersonalDetails(page, {
      fullName: 'Rohan Patel',
      email: 'rohan.patel@example.com',
      phone: '9825012345',
    })
    await clickContinue(page)

    // Step 3: KYC
    await verifyStep3Kyc(page, 'KLMNO9012P', '345678901234')
    await clickContinue(page)

    // Step 4: Address
    await fillStep4WithAutocomplete(page, 'Ahmedabad')
    await clickContinue(page)

    // Step 5: Income (Business profile)
    await page.getByRole('button', { name: /Self-Employed Business/i }).click()
    await fillStep5Income(page, '250000', '20000', '6')
    await clickContinue(page)

    // Step 6: Business Loan specific fields
    await expect(page.getByText('Business Loan Profile')).toBeVisible()
    await page.locator('#businessName').fill('Patel Precision Engineering Pvt Ltd')
    await page.locator('#businessEntityType').selectOption('pvt_ltd')
    await page.locator('#gstin').fill('24AAPFU0939F1ZV')
    await page.locator('#businessVintageYears').fill('5')
    await page.locator('#annualTurnover').fill('15000000')
    await clickContinue(page)

    // Step 7: Documents (verify business-adapted label)
    await expect(page.getByRole('heading', { name: 'Document Upload' })).toBeVisible()
    await expect(page.getByText(/Business Bank Statement \/ ITR/i)).toBeVisible()
    await expect(page.getByText(/GST Registration Certificate/i)).toBeVisible()
    await clickContinue(page)

    // Step 8: E-Signature
    await signAndAcceptStep8(page)
    await clickContinue(page)

    // Step 9: Review & Pre-Approval
    await expect(page.getByRole('heading', { name: 'Review & Pre-Approval' })).toBeVisible()
    await expect(page.getByText('Business Loan Eligibility Summary')).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText(/PRE-APPROVED|CONDITIONAL APPROVAL|MANUAL REVIEW/)).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText('Patel Precision Engineering Pvt Ltd')).toBeVisible()
    await expect(page.getByText('24AAPFU0939F1ZV')).toBeVisible()
  })
})
