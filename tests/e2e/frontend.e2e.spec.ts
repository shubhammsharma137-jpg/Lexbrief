import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('serves the holding page', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/LexBrief/)
    await expect(page.locator('h1').first()).toHaveText('Landmark judgments, briefed and verified.')
  })

  test('reports a healthy database with pgvector', async ({ request }) => {
    const res = await request.get('/health')
    expect(res.status()).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, database: 'up', pgvector: true })
  })
})
