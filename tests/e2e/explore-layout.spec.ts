/**
 * Explore layout audit across the app-polish VIEWPORTS matrix.
 */
import { test, expect } from '@playwright/test'
import { auditScreen, VIEWPORTS, type View } from './layout-audit'

const KEYS = ['[data-control="location-search"]', '[data-area="explore"]']

for (const vp of VIEWPORTS) {
  const view: View = { name: `${vp.width}x${vp.height}`, touch: vp.touch }
  test(`explore layout @ ${view.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/explore', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    const problems = await auditScreen(page, view, 'explore', KEYS)
    expect(problems, problems.join('\n')).toEqual([])
  })
}
