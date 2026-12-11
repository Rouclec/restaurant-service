import { test, expect } from '@playwright/test'

test('manager dashboard shows venue stats', async ({ page }) => {
  // Opening a table page records a visit (feeds the stats).
  await page.goto('/t/55')
  await expect(page.getByRole('button', { name: 'Call a waiter' })).toBeVisible()

  // The dashboard renders the aggregate stat cards.
  await page.goto('/manager')
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(page.getByText('Calls today')).toBeVisible()
  await expect(page.getByText('Busiest tables', { exact: false })).toBeVisible()
  await expect(page.locator('.stat-num')).toHaveCount(6)
})
