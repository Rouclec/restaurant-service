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

// A guest opening a table's page records a visit (scan).
export async function recordVisit(tableLabel: string): Promise<void> {
  await fetch(`/v1/venues/${VENUE}/visits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ table_label: tableLabel }),
  })
}

export type TableStat = { tableLabel: string; visits: number; calls: number }
export type VenueStats = {
  callsToday: number
  callsWeek: number
  servedWeek: number
  openCalls: number
  avgResponseSeconds: number
  busiestHour: number
  busiestHourCalls: number
  topTables: TableStat[]
  callsByHour: { hour: number; calls: number }[]
}

// protojson serializes int64 as strings, so coerce everything with Number().
export async function getStats(): Promise<VenueStats> {
  const d = await asJson(await fetch(`/v1/venues/${VENUE}/stats`))
  return {
    callsToday: Number(d.callsToday || 0),
    callsWeek: Number(d.callsWeek || 0),
    servedWeek: Number(d.servedWeek || 0),
    openCalls: Number(d.openCalls || 0),
    avgResponseSeconds: Number(d.avgResponseSeconds || 0),
    busiestHour: Number(d.busiestHour ?? -1),
    busiestHourCalls: Number(d.busiestHourCalls || 0),
    topTables: (d.topTables || []).map((t: { tableLabel: string; visits: unknown; calls: unknown }) => ({
      tableLabel: t.tableLabel,
      visits: Number(t.visits || 0),
      calls: Number(t.calls || 0),
    })),
    callsByHour: (d.callsByHour || []).map((h: { hour: unknown; calls: unknown }) => ({
      hour: Number(h.hour || 0),
      calls: Number(h.calls || 0),
    })),
  }
}
