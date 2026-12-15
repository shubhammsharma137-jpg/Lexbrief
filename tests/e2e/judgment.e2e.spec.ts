import { expect, test } from '@playwright/test'

import { cleanupCase, e2eCase, seedCase } from '../helpers/seedCase'

test.describe('Student studies a case', () => {
  test.beforeAll(async () => {
    await seedCase()
  })
  test.afterAll(async () => {
    await cleanupCase()
  })

  test('reads the brief, jumps to the key paragraph, copies the citation and reports an error', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto(`/judgments/${e2eCase.slug}`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(e2eCase.title)
    await expect(page.getByText('AI draft · not yet reviewed')).toBeVisible()
    await expect(page.getByText('Audio brief coming soon')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Brief' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('heading', { name: 'Held' })).toBeVisible()

    // The page links the court's PDF instead of carrying the full text.
    const pdf = page.getByRole('link', { name: /Full judgment \(PDF\)/ })
    await expect(pdf).toHaveAttribute('target', '_blank')
    await expect(pdf).toHaveAttribute('href', /_EN\.pdf$/)

    // The ratio's pinpoint opens just that paragraph in a sheet, with the PDF at its page.
    await page.getByRole('link', { name: 'op. 3, para 2' }).first().click()
    const sheet = page.getByRole('dialog', { name: 'Op. 3, para 2' })
    await expect(sheet).toBeVisible()
    await expect(sheet).toContainText('The reference is disposed of in the following terms')
    await expect(sheet.getByRole('link', { name: 'Read in the PDF, page 32' })).toHaveAttribute('href', /_EN\.pdf#page=32$/)
    await sheet.getByRole('button', { name: 'Close' }).click()
    await expect(sheet).toBeHidden()
    await expect(page).not.toHaveURL(/#o3-p2/)

    // A shared paragraph link opens the sheet on load; numbering restarts in every opinion.
    // Arrive from another page, as a shared link does, so this is a full load and not a hash change.
    await page.goto('/cases')
    await page.goto(`/judgments/${e2eCase.slug}#o2-p1`)
    await expect(page.getByRole('dialog')).toContainText('I have had the benefit of reading')
    await page.keyboard.press('Escape')

    // The Judgment tab lists the opinions and jumps to a paragraph.
    await page.getByRole('tab', { name: 'Judgment' }).click()
    await expect(page.getByRole('heading', { name: 'Opinions' })).toBeVisible()
    await page.getByLabel('Opinion').selectOption('1')
    await page.getByRole('spinbutton', { name: 'Paragraph' }).fill('1')
    await page.getByRole('button', { name: 'Show' }).click()
    await expect(page.getByRole('dialog')).toContainText('Nine judges of this Court assembled')
    await page.keyboard.press('Escape')

    await page.setViewportSize({ width: 1280, height: 900 })
    await page.getByRole('button', { name: 'Copy citation' }).click()
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${e2eCase.title}, (2017) 10 SCC 1, 2017 INSC 801`)

    await page.getByLabel('What is wrong?').fill('Para 2 of the order reads "over-ruled" with a hyphen.')
    await page.getByRole('button', { name: 'Send report' }).click()
    await expect(page.getByText('Thank you. A reviewer will check it')).toBeVisible()
  })

  test('arrow keys move between tabs', async ({ page }) => {
    await page.goto(`/judgments/${e2eCase.slug}`)
    // Keys pressed before React has hydrated the tabs do nothing, so retry until it has.
    await expect(async () => {
      await page.getByRole('tab', { name: 'Brief' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('tab', { name: 'Judgment' })).toBeFocused({ timeout: 1000 })
    }).toPass({ timeout: 15000 })
    await expect(page.getByRole('tab', { name: 'Judgment' })).toHaveAttribute('aria-selected', 'true')
  })

  test('search finds the case by its text and a citation opens it', async ({ page }) => {
    await page.goto('/')
    // The home page's own search box (the header has a second one from 768px up).
    const home = page.getByRole('main')
    await home.getByRole('searchbox').fill('Nine judges assembled')
    await home.getByRole('button', { name: 'Search' }).click()
    await expect(page).toHaveURL(/\/search\?q=/)
    const hit = page.getByRole('link').filter({ hasText: e2eCase.title })
    await expect(hit).toBeVisible()
    await expect(hit.locator('mark').first()).toBeVisible()

    await page.goto('/search?q=' + encodeURIComponent('qqzzxx no such words'))
    await expect(page.getByText('Nothing in the published cases matches')).toBeVisible()
  })

  test('a hidden judgment is not found', async ({ page }) => {
    const res = await page.goto(`/judgments/${e2eCase.hiddenSlug}`)
    expect(res?.status()).toBe(404)
  })
})
