import { expect, test } from '@playwright/test'

import { cleanupCase, e2eCase, seedCase } from '../helpers/seedCase'

test.describe('Browse tabs', () => {
  test.beforeAll(async () => {
    await seedCase()
  })

  test.afterAll(async () => {
    await cleanupCase()
  })

  test('the tab strip opens each section and marks the one you are in', async ({ page }) => {
    await page.goto('/')
    const tabs = page.getByRole('navigation', { name: 'Browse' })
    await expect(tabs.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page')

    for (const [name, path, heading] of [
      ['Courts', '/courts', 'Courts in LexBrief'],
      ['Judges', '/judges', 'Judges on the published benches'],
      ['Cases', '/cases', 'Every published judgment'],
      ['Playlists', '/playlists', 'Cases to study in order'],
      ['Topics', '/topics', 'Browse by area of law'],
      ['Account', '/account', 'Reading needs no account'],
    ] as const) {
      await tabs.getByRole('link', { name }).click()
      await expect(page).toHaveURL(path)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
      await expect(tabs.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    }
  })

  test('a filter shows as a chip, and removing the chip removes the filter', async ({ page }) => {
    await page.goto('/cases?q=excerpt')
    await expect(page.getByRole('link', { name: e2eCase.title })).toBeVisible()
    await page.goto('/cases?q=awaiting')
    await expect(page.getByText('Hidden case awaiting review')).toHaveCount(0)
    await page.goto('/cases?q=excerpt')
    await page.getByRole('link', { name: 'Remove filter: “excerpt”' }).click()
    await expect(page).toHaveURL('/cases')
  })

  test('filters from the panel', async ({ page }) => {
    await page.goto('/cases')
    await page.getByText('Filter and sort').click()
    await page.getByLabel('Title, party or citation').fill('Puttaswamy v. Union of India (excerpt)')
    await page.getByRole('button', { name: 'Show cases' }).click()
    await expect(page).toHaveURL(/q=Puttaswamy/)
    await expect(page.getByRole('heading', { level: 2, name: '1 case' })).toBeVisible()
  })

  test('the header search can look in one kind of record', async ({ page }) => {
    await page.goto('/')
    const search = page.getByRole('search').first()
    await search.getByLabel('Search in').selectOption('courts')
    await search.getByLabel('Search LexBrief').fill('Supreme')
    await search.getByRole('button', { name: 'Search' }).click()
    await expect(page).toHaveURL('/courts?q=Supreme')
    await page.getByRole('link', { name: /Supreme Court of India/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Supreme Court of India')
    await expect(page.getByRole('link', { name: e2eCase.title })).toBeVisible()
  })

  test('old track links go to the playlist', async ({ request }) => {
    const res = await request.get('/tracks/constitutional-law', { maxRedirects: 0 })
    expect(res.status()).toBe(308)
    expect(res.headers().location).toBe('/playlists/constitutional-law')
  })

  test('the browse API lists published cases only', async ({ request }) => {
    const res = await request.get('/api/browse/cases?q=excerpt&limit=100')
    expect(res.status()).toBe(200)
    const slugs = (await res.json()).cases.map((c: { slug: string }) => c.slug)
    expect(slugs).toContain(e2eCase.slug)
    expect(slugs).not.toContain(e2eCase.hiddenSlug)
  })
})
