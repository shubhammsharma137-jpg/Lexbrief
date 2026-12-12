import { expect, test } from '@playwright/test'
import { Pool } from 'pg'

import { cleanupCase, e2eCase, seedCase } from '../helpers/seedCase'

const email = `reader-${Date.now()}@lexbrief.test`
const password = 'e2e-reader-pass-71'

async function eventCount(): Promise<number> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  const res = await pool.query('SELECT count(*) FROM reader_events e JOIN reader r ON r.id = e.reader_id WHERE r.email = $1', [email])
  await pool.end()
  return Number(res.rows[0].count)
}

test.describe('Reader account and library', () => {
  test.beforeAll(async () => {
    await seedCase()
  })
  test.afterAll(async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    await pool.query('DELETE FROM reader WHERE email = $1', [email])
    await pool.end()
    await cleanupCase()
  })

  test('signs up, saves a case, keeps a note, and cannot reach staff tools', async ({ page, request }) => {
    await page.goto(`/judgments/${e2eCase.slug}`)
    await page.getByRole('link', { name: 'Sign in', exact: true }).last().click()
    await page.getByRole('link', { name: 'Create an account' }).click()
    await page.getByLabel('Name').fill('Asha Rao')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()

    // Back on the case it came from, signed in.
    await expect(page).toHaveURL(new RegExp(`/judgments/${e2eCase.slug}`))
    await expect(page.getByRole('link', { name: 'Library' })).toBeVisible()

    // Asked once about usage events; nothing is recorded before the answer.
    const prompt = page.getByRole('region', { name: 'Help us learn whether LexBrief works' })
    await expect(prompt).toBeVisible()
    expect(await eventCount()).toBe(0)
    await prompt.getByRole('button', { name: 'Yes, record' }).click()
    await expect(prompt).toBeHidden()
    await page.reload()
    await expect.poll(eventCount).toBeGreaterThan(0)

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.getByRole('button', { name: 'Save to library' }).click()
    await expect(page.getByRole('button', { name: 'Saved to library' })).toHaveAttribute('aria-pressed', 'true')

    await page.getByLabel('Add a note').fill('Order of the Court: compare with Kharak Singh.')
    await page.getByLabel('Paragraph (optional)', { exact: true }).last().fill('o3-p2')
    await page.getByRole('button', { name: 'Add note' }).click()
    await expect(page.getByText('Order of the Court: compare with Kharak Singh.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'op. 3, para 2' }).last()).toBeVisible()

    await page.getByRole('link', { name: 'Library' }).click()
    await expect(page.getByRole('heading', { name: 'Asha’s cases' })).toBeVisible()
    await expect(page.getByRole('link', { name: new RegExp('1 note') })).toBeVisible()

    // Turning usage events off deletes what was recorded.
    await page.getByRole('button', { name: 'Turn off and delete what was recorded' }).click()
    await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible()
    expect(await eventCount()).toBe(0)

    // A reader session is not a staff session.
    const cookies = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join('; ')
    const me = await request.get('/api/staff/me', { headers: { cookie: cookies } })
    expect((await me.json()).user).toBeNull()
    const write = await request.post('/api/judgments', { headers: { cookie: cookies }, data: { title: 'x', slug: 'x', decisionDate: '2020-01-01' } })
    expect([401, 403]).toContain(write.status())
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/login/)

    // Signing out ends the library.
    await page.goto('/library')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('link', { name: 'Sign in', exact: true }).first()).toBeVisible()
    await page.goto('/library')
    await expect(page).toHaveURL(/\/sign-in\?next=%2Flibrary|\/sign-in\?next=\/library/)
  })

  test('a wrong password shows a plain message', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByLabel('Email').fill('nobody@lexbrief.test')
    await page.getByLabel('Password').fill('not-the-password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.alert-error')).toHaveText('That email and password do not match an account.')
  })
})
