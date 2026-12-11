import { test, expect } from '@playwright/test'

const VENUE = 'demo-venue'

// One end-to-end journey that exercises the whole slice in sequence, across
// three real browsers (a guest + two waiters). This is the "always keep it
// green" test; run it slowly with `npm run demo` to watch it happen.
//
//   guest raises a call
//     -> it arrives LIVE on both waiter floors (SSE, no reload)
//     -> waiter A accepts; waiter B's row disappears live ("taken by someone")
//     -> the guest sees who is on the way
//     -> the call moves to the waiter's "Claimed" list
//     -> and the correctness guarantee: two waiters racing one call, exactly one wins
test('full journey: call -> live floor -> accept -> others update -> guest notified -> claimed', async ({ browser, request }) => {
  const table = String(10 + Math.floor(Math.random() * 89))

  const guestCtx = await browser.newContext()
  const waiterACtx = await browser.newContext()
  const waiterBCtx = await browser.newContext()
  const guest = await guestCtx.newPage()
  const floorA = await waiterACtx.newPage()
  const floorB = await waiterBCtx.newPage()

  await floorA.goto('/')
  await floorB.goto('/')
  await guest.goto(`/t/${table}`)

  // 1) Guest raises a service call.
  await guest.getByRole('button', { name: 'Call a waiter' }).click()
  await expect(guest.getByRole('heading', { name: 'Waiter notified' })).toBeVisible()

  // 2) It appears live on both waiter screens — no reload.
  const rowA = floorA.locator('.cell', { hasText: `Table ${table}` })
  const rowB = floorB.locator('.cell', { hasText: `Table ${table}` })
  await expect(rowA).toBeVisible({ timeout: 10_000 })
  await expect(rowB).toBeVisible({ timeout: 10_000 })

  // 3) Waiter A accepts. Waiter B's row disappears live — the call is taken.
  await rowA.getByRole('button', { name: 'Accept' }).click()
  await expect(rowB).toBeHidden({ timeout: 10_000 })

  // 4) The guest sees a waiter is on the way.
  await expect(guest.getByText(/is coming/)).toBeVisible({ timeout: 10_000 })

  // 5) On waiter A's floor, the call now lives under the "Accepted" tab.
  await floorA.getByRole('button', { name: 'Accepted' }).click()
  await expect(floorA.locator('.cell', { hasText: `Table ${table}` })).toBeVisible()

  // 5b) Waiter marks it served — it leaves the floor entirely.
  await floorA.locator('.cell', { hasText: `Table ${table}` }).getByRole('button', { name: 'Done' }).click()
  await expect(floorA.locator('.cell', { hasText: `Table ${table}` })).toBeHidden({ timeout: 10_000 })

  // 6) Correctness guarantee: two waiters race the SAME fresh call; exactly one wins.
  const created = await request.post(`/v1/venues/${VENUE}/calls`, { data: { table_label: `T-race-${Date.now()}` } })
  const { id } = await created.json()
  const [ra, rb] = await Promise.all([
    request.post(`/v1/venues/${VENUE}/calls/${id}:accept`, { data: { waiter_name: 'Ama' } }),
    request.post(`/v1/venues/${VENUE}/calls/${id}:accept`, { data: { waiter_name: 'Kojo' } }),
  ])
  expect([ra, rb].filter((r) => r.ok()).length).toBe(1)

  // brief hold so the final state is visible when watching in demo mode
  await guest.waitForTimeout(1500)

  await guestCtx.close()
  await waiterACtx.close()
  await waiterBCtx.close()
})
