import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getStats } from './api'

function fmtDuration(s: number): string {
  const sec = Math.round(s)
  if (sec <= 0) return '—'
  if (sec < 60) return `${sec}s`
  const m = Math.floor(sec / 60)
  const r = sec % 60
  return r ? `${m}m ${r}s` : `${m}m`
}

function fmtHour(h: number): string {
  if (h < 0) return '—'
  const hh = (x: number) => `${String(x).padStart(2, '0')}:00`
  return `${hh(h)}–${hh((h + 1) % 24)}`
}

function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className={`stat ${accent ? 'stat-accent' : ''}`}>
      <div className="stat-num">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

export default function ManagerScreen() {
  const { data, isLoading } = useQuery({ queryKey: ['stats'], queryFn: getStats, refetchInterval: 10000 })
  const topMax = Math.max(1, ...(data?.topTables.map((t) => t.visits) ?? [1]))

  return (
    <div className="app">
      <header className="nav">
        <div className="nav-row">
          <span className="kicker">Le Jardin · Manager</span>
          <span className="avatar">M</span>
        </div>
        <h1 className="title">Overview</h1>
      </header>

      <main className="main">
        {isLoading || !data ? (
          <div className="empty">Loading…</div>
        ) : (
          <>
            <div className="stat-grid">
              <Stat label="Calls today" value={data.callsToday} />
              <Stat label="Calls · 7 days" value={data.callsWeek} />
              <Stat label="Served · 7 days" value={data.servedWeek} />
              <Stat label="Open now" value={data.openCalls} accent />
            </div>
            <div className="stat-grid stat-grid-tight">
              <Stat label="Avg response" value={fmtDuration(data.avgResponseSeconds)} />
              <Stat
                label="Busiest hour"
                value={fmtHour(data.busiestHour)}
                sub={data.busiestHour >= 0 ? `${data.busiestHourCalls} calls` : undefined}
              />
            </div>

            <div className="section-label">Busiest tables · 7 days</div>
            {data.topTables.length === 0 ? (
              <div className="empty">No visits yet.</div>
            ) : (
              <div className="group">
                {data.topTables.map((t) => {
                  const label = t.tableLabel.replace(/^T/i, '')
                  return (
                    <div className="cell" key={t.tableLabel}>
                      <div className="tile ok">{label}</div>
                      <div className="col">
                        <div className="t">Table {label}</div>
                        <div className="bar">
                          <span style={{ width: `${(t.visits / topMax) * 100}%` }} />
                        </div>
                      </div>
                      <div className="tstat">{t.visits} visits · {t.calls} calls</div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
