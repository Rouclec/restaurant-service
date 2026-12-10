import { test, expect } from '@playwright/test'

// The headline flow: a guest at a table raises a call, it reaches the waiter
// screen live, the waiter accepts, and the guest screen flips to "on the way"
// — all over SSE, across two independent browser contexts (two devices).
test('guest call reaches the waiter live, and accepting flips the guest screen', async ({ browser }) => {
  const table = String(1000 + Math.floor(Math.random() * 9000))

  const guestCtx = await browser.newContext()
  const waiterCtx = await browser.newContext()
  const guest = await guestCtx.newPage()
  const waiter = await waiterCtx.newPage()

  await waiter.goto('/')
  await guest.goto(`/t/${table}`)

  // Guest raises the call.
  await guest.getByRole('button', { name: 'Call a waiter' }).click()
  await expect(guest.getByRole('heading', { name: 'Waiter notified' })).toBeVisible()

  // It shows up on the waiter screen in real time (no reload).
  const row = waiter.locator('.cell', { hasText: `Table ${table}` })
  await expect(row).toBeVisible({ timeout: 10_000 })

  // Waiter accepts it.
  await row.getByRole('button', { name: 'Accept' }).click()

  // The guest screen flips to "… is coming", live.
  await expect(guest.getByText(/is coming/)).toBeVisible({ timeout: 10_000 })

  await guestCtx.close()
  await waiterCtx.close()
})
