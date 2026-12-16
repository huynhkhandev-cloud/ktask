import { expect, test } from '@playwright/test'
import { MongoClient } from 'mongodb'

// Unique per run: the browser database is not wiped between runs.
const run = Date.now().toString(36)
const username = `e2e-${run}`
const password = `Browser-test-${run}`

/** Stands in for clicking the emailed link: tests send no mail. */
async function verifyEmail(email: string) {
  const client = await MongoClient.connect(process.env.E2E_MONGO_URI!)
  try {
    await client
      .db()
      .collection('users')
      .updateOne({ email }, { $set: { email_verified_at: new Date() } })
  } finally {
    await client.close()
  }
}

test('an anonymous visitor is sent to the sign-in page', async ({ page }) => {
  await page.goto('/projects')

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fprojects/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('a new user registers, creates a workspace and a project, then switches language', async ({
  page,
}) => {
  await page.goto('/register')
  await page.getByLabel('Display name').fill('Browser Tester')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Email').fill(process.env.E2E_ADMIN_EMAIL!)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: /create account/i }).click()
  await expect(page).toHaveURL(/\/dashboard/)
  await verifyEmail(process.env.E2E_ADMIN_EMAIL!)
  await page.reload()

  await page.getByRole('button', { name: /^Active workspace/ }).click()
  await page.getByRole('menuitem', { name: 'New workspace' }).click()
  const workspaceDialog = page.getByRole('dialog')
  await workspaceDialog.getByLabel('Workspace name').fill(`Space ${run}`)
  await workspaceDialog.getByRole('button', { name: 'Create workspace' }).click()
  await expect(page.getByLabel('Active workspace')).toBeVisible()

  await page.getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: /new project/i }).first().click()
  const projectDialog = page.getByRole('dialog')
  await projectDialog.getByLabel(/name/i).first().fill(`Project ${run}`)
  await projectDialog.getByRole('button', { name: /create/i }).click()
  await expect(page.getByText(`Project ${run}`).first()).toBeVisible()

  await page.getByRole('button', { name: 'Switch interface language' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Dự án', exact: true })).toBeVisible()
})
