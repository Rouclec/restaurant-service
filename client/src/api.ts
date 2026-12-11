export type ServiceCall = {
  id: string
  venueId: string
  tableLabel: string
  status: 'waiting' | 'accepted' | string
  acceptedBy?: string
  createdAt: string
  acceptedAt?: string | null
}

// Single venue for now; becomes the installed venue id later.
export const VENUE = 'demo-venue'

async function asJson(res: Response) {
  if (!res.ok) {
    throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
  }
  return res.json()
}

export async function listActive(): Promise<ServiceCall[]> {
  const data = await asJson(await fetch(`/v1/venues/${VENUE}/calls`))
  return data.calls ?? []
}

export async function acceptCall(id: string, waiter: string): Promise<ServiceCall> {
  return asJson(
    await fetch(`/v1/venues/${VENUE}/calls/${id}:accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ waiter_name: waiter }),
    }),
  )
}

export async function serveCall(id: string): Promise<ServiceCall> {
  return asJson(
    await fetch(`/v1/venues/${VENUE}/calls/${id}:serve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
  )
}

export async function createCall(tableLabel: string): Promise<ServiceCall> {
  return asJson(
    await fetch(`/v1/venues/${VENUE}/calls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table_label: tableLabel }),
    }),
  )
}
