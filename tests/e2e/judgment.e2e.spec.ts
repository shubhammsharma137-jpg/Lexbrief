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

    // The ratio's pinpoint opens the Judgment tab at the Order of the Court, para 2.
    await page.getByRole('link', { name: 'op. 3, para 2' }).first().click()
    await expect(page.getByRole('tab', { name: 'Judgment' })).toHaveAttribute('aria-selected', 'true')
    const para = page.locator('#o3-p2')
    await expect(para).toBeInViewport()
    await expect(para).toHaveClass(/key/)
    await expect(para).toContainText('The reference is disposed of in the following terms')

    // Paragraph numbering restarts in every opinion.
    await expect(page.locator('#o1-p1')).toContainText('Nine judges of this Court assembled')
    await expect(page.locator('#o2-p1')).toContainText('I have had the benefit of reading')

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
    await page.getByRole('tab', { name: 'Brief' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Judgment' })).toBeFocused()
    await expect(page.getByRole('tab', { name: 'Judgment' })).toHaveAttribute('aria-selected', 'true')
  })

  test('a hidden judgment is not found', async ({ page }) => {
    const res = await page.goto(`/judgments/${e2eCase.hiddenSlug}`)
    expect(res?.status()).toBe(404)
  })
})
