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

test.describe('Home Loan — LTV Cross-Step Validation & Full Flow', () => {
  test('blocks >80% LTV on Step 6, passes once adjusted, and completes to Step 9', async ({
    page,
  }) => {
    await clearDraftState(page)

    // Step 1: Home Loan — choose ₹45,00,000 initially
    await page.getByRole('button', { name: /Home Loan/i }).click()
    await page.locator('#requestedAmount').fill('4500000')
    await page.locator('#tenureMonths').fill('240')
    await clickContinue(page)

    // Step 2: Personal Details
    await fillStep2PersonalDetails(page, {
      fullName: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      phone: '9811223344',
    })
    await clickContinue(page)

    // Step 3: KYC
    await verifyStep3Kyc(page, 'FGHIJ5678K', '234567890123')
    await clickContinue(page)

    // Step 4: Address
    await fillStep4WithAutocomplete(page, 'Powai')
    await clickContinue(page)

    // Step 5: Income (high enough to afford home loan EMI comfortably)
    await fillStep5Income(page, '200000', '10000', '8')
    await clickContinue(page)

    // Step 6: Home Loan fields + Cross-step LTV validation
    await expect(page.getByText('Home Loan Property Details')).toBeVisible()
    await expect(page.getByText('Live Loan-to-Value (LTV) Ratio')).toBeVisible()

    // Property value ₹50,00,000 with requested loan ₹45,00,000 => 90% LTV (> 80%!)
    await page.locator('#propertyType').selectOption('ready_to_move')
    await page.locator('#propertyCity').fill('Mumbai')
    await page.locator('#propertyValue').fill('5000000')
    await page.locator('#downPayment').fill('500000')
    await page.locator('#builderName').fill('Hiranandani Developers')

    // Assert live LTV % and cross-step warning appear
    await expect(page.getByText('90.0%')).toBeVisible()
    await expect(page.getByText('Cross-Step Policy Warning')).toBeVisible()
    await expect(page.getByText(/LTV exceeds 80%/i)).toBeVisible()

    // Try continuing — downPayment < 20% should block Step 6
    await clickContinue(page)
    await expect(page.getByRole('heading', { name: 'Loan-Specific Details' })).toBeVisible()
    await expect(page.locator('#downPayment-error')).toContainText(
      /Down payment must be at least 20%/i,
    )

    // Fix property value to ₹60,00,000 and downPayment to ₹15,00,000 (75% LTV <= 80%)
    await page.locator('#propertyValue').fill('6000000')
    await page.locator('#downPayment').fill('1500000')

    await expect(page.getByText('75.0%')).toBeVisible()
    await expect(page.getByText('Cross-Step Policy Warning')).toBeHidden()
    await clickContinue(page)

    // Step 7: Document Upload (proceed)
    await expect(page.getByRole('heading', { name: 'Document Upload' })).toBeVisible()
    await expect(page.getByText(/Property Allotment \/ Sale Agreement/i)).toBeVisible()
    await clickContinue(page)

    // Step 8: E-Signature
    await signAndAcceptStep8(page)
    await clickContinue(page)

    // Step 9: Review & Pre-Approval
    await expect(page.getByRole('heading', { name: 'Review & Pre-Approval' })).toBeVisible()
    await expect(page.getByText('Home Loan Eligibility Summary')).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText('PRE-APPROVED')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Hiranandani Developers · Mumbai')).toBeVisible()
  })
})
