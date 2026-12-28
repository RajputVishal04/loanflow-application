import { expect, test } from '@playwright/test'

import {
  clearDraftState,
  clickContinue,
  fillStep2PersonalDetails,
  fillStep4WithAutocomplete,
  verifyStep3Kyc,
} from './helpers'

test.describe('Auto-Save & Resume Draft Flow', () => {
  test('auto-saves Steps 1-4, prompts resume on reload, and restores all fields', async ({
    page,
  }) => {
    await clearDraftState(page)

    // Step 1: Loan Selection
    await page.getByRole('button', { name: /Personal Loan/i }).click()
    await page.locator('#requestedAmount').fill('650000')
    await page.locator('#tenureMonths').fill('48')
    await clickContinue(page)

    // Step 2: Personal Details
    await fillStep2PersonalDetails(page, {
      fullName: 'Ananya Nair',
      email: 'ananya.nair@example.com',
      phone: '9845098765',
      dob: '1992-11-10',
      maritalStatus: 'married',
    })
    await clickContinue(page)

    // Step 3: KYC Verification
    await verifyStep3Kyc(page, 'PQRST3456V', '456789012345')
    await clickContinue(page)

    // Step 4: Address Details
    await expect(page.getByRole('heading', { name: 'Address Details' })).toBeVisible()
    // Wait for debounced auto-save (1500ms) PUT request carrying Step 4 data
    const savePromise = page.waitForResponse((res) => {
      if (res.request().method() !== 'PUT') return false
      if (!res.url().includes('/api/applications/')) return false
      if (res.status() !== 200) return false
      try {
        const body = res.request().postDataJSON() as { current_step?: number }
        return body?.current_step === 4
      } catch {
        return false
      }
    })
    await fillStep4WithAutocomplete(page, 'Pune')
    const savedStreet = await page.locator('#addressLine1').inputValue()
    const savedCity = await page.locator('#city').inputValue()
    const savedState = await page.locator('#state').inputValue()
    const savedPincode = await page.locator('#pincode').inputValue()

    await savePromise
    await expect(page.getByText(/Saved at \d{1,2}:\d{2}/i).first()).toBeVisible({
      timeout: 10_000,
    })

    // Reload browser page
    await page.reload()

    // Assert "Resume Saved Application" banner is displayed
    await expect(page.getByText('Resume Saved Application')).toBeVisible({ timeout: 10_000 })
    await page.getByRole('button', { name: 'Resume' }).click()

    // Verify we landed back on Step 4 with all entered values intact
    await expect(page.getByRole('heading', { name: 'Address Details' })).toBeVisible()
    await expect(page.locator('#addressLine1')).toHaveValue(savedStreet)
    await expect(page.locator('#city')).toHaveValue(savedCity)
    await expect(page.locator('#state')).toHaveValue(savedState)
    await expect(page.locator('#pincode')).toHaveValue(savedPincode)

    // Navigate back to verify Step 2 & Step 1 values were preserved as well
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.locator('#panNumber')).toHaveValue('PQRST3456V')

    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.locator('#fullName')).toHaveValue('Ananya Nair')
    await expect(page.locator('#email')).toHaveValue('ananya.nair@example.com')
    await expect(page.locator('#phone')).toHaveValue('9845098765')

    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.locator('#requestedAmount')).toHaveValue('650000')
    await expect(page.locator('#tenureMonths')).toHaveValue('48')
  })
})
