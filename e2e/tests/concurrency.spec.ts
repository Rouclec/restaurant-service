import { test, expect } from '@playwright/test'

const VENUE = 'demo-venue'

// The correctness guarantee: when two waiters accept the same call at the same
// instant, exactly one wins. Driven at the API so the race is real and the
// assertion is deterministic.
test('exactly one waiter wins a contested call', async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: 'http://localhost:8080' })

  const created = await api.post(`/v1/venues/${VENUE}/calls`, {
    data: { table_label: `T-race-${Date.now()}` },
  })
  expect(created.ok()).toBeTruthy()
  const { id } = await created.json()

  const [a, b] = await Promise.all([
    api.post(`/v1/venues/${VENUE}/calls/${id}:accept`, { data: { waiter_name: 'Ama' } }),
    api.post(`/v1/venues/${VENUE}/calls/${id}:accept`, { data: { waiter_name: 'Kojo' } }),
  ])

  const winners = [a, b].filter((r) => r.ok()).length
  const losers = [a, b].filter((r) => !r.ok()).length
  expect(winners).toBe(1)
  expect(losers).toBe(1)

  await api.dispose()
})
