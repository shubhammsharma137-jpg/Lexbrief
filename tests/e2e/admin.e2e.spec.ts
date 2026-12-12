import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'

test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    await seedTestUser()

    // A context made by hand does not inherit the config's baseURL.
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('can navigate to dashboard', async () => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.locator('span[title="Dashboard"]').first()).toBeVisible()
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

  test('can open the usage report from the nav', async () => {
    await page.goto('/admin')
    // The nav drawer may be collapsed at this viewport, so check the link and then follow its href.
    await expect(page.getByRole('link', { name: 'Usage report' })).toHaveAttribute('href', '/admin/usage-report')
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
