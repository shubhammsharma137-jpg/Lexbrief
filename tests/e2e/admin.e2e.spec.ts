import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'
import { cleanupCase, seedCase } from '../helpers/seedCase'

test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    await seedTestUser()
    await seedCase()

    // A context made by hand does not inherit the config's baseURL.
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
    await cleanupCase()
  })

  test('the dashboard is a worklist, not a grid of tiles', async () => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByRole('heading', { name: 'Desk', level: 1 })).toBeVisible()
    const counts = page.getByRole('navigation', { name: 'What needs attention' })
    await expect(counts.getByRole('link', { name: /Waiting to be published/ })).toBeVisible()
    const waiting = page.locator('section', { has: page.getByRole('heading', { name: 'Waiting to be published' }) })
    await expect(waiting.getByRole('link', { name: 'Hidden case awaiting review' })).toBeVisible()
    const all = page.locator('section', { has: page.getByRole('heading', { name: 'Everything' }) })
    await expect(all.getByRole('link', { name: 'Judgments', exact: true })).toHaveAttribute('href', '/admin/collections/judgments')
    await expect(page.locator('.dashboard__card-list')).toHaveCount(0)
  })

  test('can open the staff list', async () => {
    await page.goto('/admin/collections/staff')
    await expect(page).toHaveURL(/\/admin\/collections\/staff$/)
    await expect(page.locator('h1', { hasText: 'Staff' }).first()).toBeVisible()
  })

  test('can open the new staff form with a role field', async () => {
    await page.goto('/admin/collections/staff/create')
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/[a-zA-Z0-9-_]+/)
    await expect(page.locator('input[name="email"]')).toBeVisible()
    await expect(page.locator('#field-role')).toBeVisible()
  })

  test('review queue lists hidden cases and open error reports', async () => {
    const res = await page.request.get('/api/judgments?where[slug][equals]=e2e-puttaswamy-excerpt&depth=0')
    const judgmentId = (await res.json()).docs[0].id
    await page.request.post('/api/error-reports', { data: { judgment: judgmentId, anchor: 'o3-p2', message: 'Queue check: misread word' } })

    await page.goto('/admin')
    await expect(page.getByRole('link', { name: 'Review queue', exact: true })).toHaveAttribute('href', '/admin/review-queue')
    await page.goto('/admin/review-queue')
    await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible()
    const waiting = page.locator('section', { has: page.getByRole('heading', { name: /Waiting to be published/ }) })
    await expect(waiting.getByRole('link', { name: 'Hidden case awaiting review' })).toBeVisible()
    await expect(waiting.getByRole('link', { name: /e2e|excerpt/i })).toHaveCount(0)
    const reports = page.locator('section', { has: page.getByRole('heading', { name: /Error reports/ }) })
    await expect(reports.getByText('Queue check: misread word')).toBeVisible()
  })

  test('"Draft with AI" explains why it cannot draft while drafting is off', async () => {
    const res = await page.request.get('/api/judgments?where[slug][equals]=e2e-puttaswamy-excerpt&depth=0')
    const judgmentId = (await res.json()).docs[0].id
    await page.goto(`/admin/collections/judgments/${judgmentId}`)
    const button = page.getByRole('button', { name: 'Draft with AI' })
    await button.scrollIntoViewIfNeeded()
    await button.click()
    await expect(page.getByRole('alert').filter({ hasText: 'Drafting is turned off in Settings → AI services.' })).toBeVisible()
  })

  test('can open the usage report from the nav', async () => {
    await page.goto('/admin')
    // The nav drawer may be collapsed at this viewport, so check the link and then follow its href.
    await expect(page.getByRole('link', { name: 'Usage report', exact: true })).toHaveAttribute('href', '/admin/usage-report')
    await page.goto('/admin/usage-report')
    await expect(page).toHaveURL(/\/admin\/usage-report$/)
    await expect(page.getByRole('heading', { name: 'Usage report' })).toBeVisible()
    await expect(page.getByRole('rowheader', { name: 'Came back within a week' })).toBeVisible()
  })
})

test('the usage report needs a staff login', async ({ page }) => {
  await page.goto('/admin/usage-report')
  // Payload sends a signed-out visitor to its login (or to create-first-user on an empty database).
  await expect(page).toHaveURL(/\/admin\/(login|create-first-user)/)
  await expect(page.getByRole('heading', { name: 'Usage report' })).toHaveCount(0)
})
