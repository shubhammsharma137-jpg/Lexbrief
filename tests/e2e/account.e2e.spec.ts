import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import { Pool } from 'pg'

import { cleanupCase, e2eCase, seedCase } from '../helpers/seedCase'

const email = `account-${Date.now()}@lexbrief.test`
const password = 'e2e-account-pass-42'

async function readerExists(): Promise<boolean> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  const res = await pool.query('SELECT 1 FROM reader WHERE email = $1', [email])
  await pool.end()
  return res.rowCount === 1
}

test.describe('Account: password reset, data download, deletion', () => {
  test.beforeAll(async () => {
    await seedCase()
  })
  test.afterAll(async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    await pool.query('DELETE FROM reader WHERE email = $1', [email])
    await pool.end()
    await cleanupCase()
  })

  test('forgot password: same answer for any address, and an old link says so', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByRole('link', { name: 'Forgot your password?' }).click()
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
    await page.getByLabel('Email').fill(`nobody-${Date.now()}@lexbrief.test`)
    await page.getByRole('button', { name: 'Send reset link' }).click()
    await expect(page.getByRole('status')).toContainText('If that email has a LexBrief account')

    await page.goto('/reset-password?error=INVALID_TOKEN')
    await expect(page.getByRole('heading', { name: 'This link has expired' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Send a new link' })).toHaveAttribute('href', '/forgot-password')
  })

  test('downloads my data, then deletes the account for good', async ({ page }) => {
    await page.goto('/sign-in?new=1')
    await page.getByLabel('Name').fill('Meera Iyer')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('link', { name: 'Library' })).toBeVisible()

    await page.goto(`/judgments/${e2eCase.slug}`)
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.getByRole('button', { name: 'Save to library' }).click()
    await expect(page.getByRole('button', { name: 'Saved to library' })).toBeVisible()

    await page.goto('/account')
    const section = page.getByRole('region', { name: 'Your data' })
    const [download] = await Promise.all([page.waitForEvent('download'), section.getByRole('link', { name: 'Download my data' }).click()])
    expect(download.suggestedFilename()).toMatch(/^lexbrief-my-data-\d{4}-\d{2}-\d{2}\.json$/)
    const data = JSON.parse(readFileSync((await download.path())!, 'utf8'))
    expect(data.account.email).toBe(email)
    expect(data.savedCases.map((s: { case: string }) => s.case)).toEqual([e2eCase.slug])

    await section.getByRole('button', { name: 'Delete my account' }).click()
    await section.getByLabel('Your password').fill(password)
    await section.getByLabel('Type DELETE to confirm').fill('delete')
    await section.getByRole('button', { name: 'Delete my account' }).click()
    await expect(section.getByRole('alert')).toHaveText('Type DELETE to confirm.')
    expect(await readerExists()).toBe(true)

    await section.getByLabel('Type DELETE to confirm').fill('DELETE')
    await section.getByRole('button', { name: 'Delete my account' }).click()
    await expect(page).toHaveURL(/\/\?deleted=1$/)
    await expect.poll(readerExists).toBe(false)
    await page.goto('/account')
    await expect(page.getByRole('link', { name: 'Library' })).toHaveCount(0)
  })

  test('sitemap lists published cases; robots keeps non-production servers out', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text()
    expect(sitemap).toContain(`/judgments/${e2eCase.slug}</loc>`)
    expect(sitemap).not.toContain('/admin')
    const robots = await (await request.get('/robots.txt')).text()
    expect(robots).toMatch(/Disallow: \//)
  })
})
