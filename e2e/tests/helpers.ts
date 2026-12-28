import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const FIXTURE_PNG = path.resolve(__dirname, '../fixtures/sample-pan.png')
export const FIXTURE_PDF = path.resolve(__dirname, '../fixtures/sample-doc.pdf')

export async function clearDraftState(page: Page) {
  await page.goto('/')
  await page.evaluate(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Loan Selection' })).toBeVisible()
}

export async function clickContinue(page: Page) {
  await page.getByRole('button', { name: 'Continue' }).click()
}

export async function fillStep2PersonalDetails(
  page: Page,
  overrides?: Partial<{
    fullName: string
    email: string
    phone: string
    dob: string
    maritalStatus: string
  }>,
) {
  const data = {
    fullName: 'Aarav Mehta',
    email: 'aarav.mehta@example.com',
    phone: '9876543210',
    dob: '1994-05-20',
    maritalStatus: 'single',
    ...overrides,
  }
  await page.locator('#fullName').fill(data.fullName)
  await page.locator('#email').fill(data.email)
  await page.locator('#phone').fill(data.phone)
  await page.locator('#dob').fill(data.dob)
  await page.locator('#maritalStatus').selectOption(data.maritalStatus)
}

export async function verifyStep3Kyc(
  page: Page,
  pan = 'ABCDE1234F',
  aadhaar = '123456789012',
) {
  await page.locator('#panNumber').fill(pan)
  await page.getByRole('button', { name: 'Verify PAN' }).click()
  await expect(page.getByText(/PAN Verified/i)).toBeVisible({ timeout: 15_000 })

  await page.locator('#aadhaarNumber').fill(aadhaar)
  await page.getByRole('button', { name: 'Verify Aadhaar' }).click()
  await expect(page.getByText(/Aadhaar e-KYC Verified/i)).toBeVisible({ timeout: 15_000 })
}

export async function fillStep4WithAutocomplete(page: Page, query = 'Bengaluru') {
  const searchBox = page.locator('#addressAutocomplete')
  await searchBox.fill(query)
  const listbox = page.getByRole('listbox', { name: 'Address suggestions' })
  await expect(listbox).toBeVisible({ timeout: 10_000 })
  await listbox.getByRole('option').first().click()

  await expect(page.locator('#city')).not.toHaveValue('')
  await expect(page.locator('#state')).not.toHaveValue('')
  await expect(page.locator('#pincode')).toHaveValue(/^\d{6}$/)
}

export async function fillStep5Income(
  page: Page,
  monthlyIncome: string,
  existingEmi = '5000',
  experience = '4',
) {
  await page.locator('#monthlyIncome').fill(monthlyIncome)
  await page.locator('#existingEmi').fill(existingEmi)
  await page.locator('#workExperienceYears').fill(experience)
}

export async function uploadStep7Docs(page: Page) {
  // Upload PNG to PAN Card slot (triggers browser-image-compression)
  await page.getByLabel('Upload PAN Card').setInputFiles(FIXTURE_PNG)
  await expect(page.getByText('sample-pan.png')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/\d+%\s*saved|Optimized/i)).toBeVisible({ timeout: 20_000 })

  // Upload PDF to Identity Proof slot
  await page
    .getByLabel(/Upload Identity Proof/i)
    .setInputFiles(FIXTURE_PDF)
  await expect(page.getByText('sample-doc.pdf')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/PDF Document/i)).toBeVisible()
}

export async function signAndAcceptStep8(page: Page) {
  const canvas = page.getByLabel('Signature pad canvas')
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Signature canvas bounding box not available')

  const startX = box.x + box.width * 0.2
  const startY = box.y + box.height * 0.5
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 80, startY - 20, { steps: 6 })
  await page.mouse.move(startX + 160, startY + 15, { steps: 6 })
  await page.mouse.move(startX + 240, startY - 10, { steps: 6 })
  await page.mouse.up()

  await page.getByRole('button', { name: 'Save Signature' }).click()
  await expect(page.getByText('Captured Signature Preview')).toBeVisible()
  await page.locator('#termsAccepted').check()
}
