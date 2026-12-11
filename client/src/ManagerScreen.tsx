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

// Warm, on-brand palette for the donut segments.
const SEG = ['#C0533A', '#C9962E', '#2F8A52', '#4C6B8A', '#9A6A4F']

// A single-value radial gauge with the number in the middle.
function Ring({ pct, center, caption }: { pct: number; center: string; caption: string }) {
  const r = 54
  const c = 2 * Math.PI * r
  const off = c * (1 - Math.max(0, Math.min(1, pct)))
  return (
    <svg viewBox="0 0 140 140" className="gauge" role="img" aria-label={`${caption}: ${center}`}>
      <circle cx="70" cy="70" r={r} className="ring-track" />
      <circle
        cx="70"
        cy="70"
        r={r}
        className="ring-val"
        strokeDasharray={c}
        strokeDashoffset={off}
        transform="rotate(-90 70 70)"
      />
      <text x="70" y="67" className="ring-center">{center}</text>
      <text x="70" y="88" className="ring-cap">{caption}</text>
    </svg>
  )
}

// A multi-segment donut built from stacked arcs.
function Donut({ segments, centerNum, centerCap }: {
  segments: { label: string; value: number; color: string }[]
  centerNum: string
  centerCap: string
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  const r = 54
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`${centerCap}: ${centerNum}`}>
      <circle cx="70" cy="70" r={r} className="ring-track" />
      {segments.map((s) => {
        const len = (s.value / total) * c
        const el = (
          <circle
            key={s.label}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            strokeWidth="14"
            stroke={s.color}
            strokeLinecap="butt"
            strokeDasharray={`${len} ${c - len}`}
            strokeDashoffset={-acc}
            transform="rotate(-90 70 70)"
          />
        )
        acc += len
        return el
      })}
      <text x="70" y="67" className="ring-center">{centerNum}</text>
      <text x="70" y="88" className="ring-cap">{centerCap}</text>
    </svg>
  )
}

// A 24-hour radial chart: each hour is a spoke whose length is its call volume.
function BusyClock({ hours, peak }: { hours: number[]; peak: number }) {
  const max = Math.max(1, ...hours)
  const cx = 100
  const cy = 100
  const inner = 42
  const outer = 86
  return (
    <svg viewBox="0 0 200 200" className="clock" role="img" aria-label="Calls by hour of day">
      <circle cx={cx} cy={cy} r={inner - 7} className="clock-core" />
      {/* 24-hour frame ticks */}
      {hours.map((_, h) => {
        const ang = (h / 24) * 2 * Math.PI - Math.PI / 2
        return (
          <line
            key={`t${h}`}
            x1={cx + Math.cos(ang) * inner}
            y1={cy + Math.sin(ang) * inner}
            x2={cx + Math.cos(ang) * (inner + 5)}
            y2={cy + Math.sin(ang) * (inner + 5)}
            className="clock-tick"
          />
        )
      })}
      {/* activity bars */}
      {hours.map((v, h) => {
        if (v <= 0) return null
        const ang = (h / 24) * 2 * Math.PI - Math.PI / 2
        const len = inner + (v / max) * (outer - inner)
        return (
          <line
            key={`b${h}`}
            x1={cx + Math.cos(ang) * inner}
            y1={cy + Math.sin(ang) * inner}
            x2={cx + Math.cos(ang) * len}
            y2={cy + Math.sin(ang) * len}
            className={h === peak ? 'clock-bar peak' : 'clock-bar'}
          />
        )
      })}
      {[0, 6, 12, 18].map((h) => {
        const ang = (h / 24) * 2 * Math.PI - Math.PI / 2
        return (
          <text
            key={h}
            x={cx + Math.cos(ang) * (outer + 11)}
            y={cy + Math.sin(ang) * (outer + 11) + 3}
            className="clock-lbl"
          >
            {String(h).padStart(2, '0')}
          </text>
        )
      })}
    </svg>
  )
}

export default function ManagerScreen() {
  const { data, isLoading } = useQuery({ queryKey: ['stats'], queryFn: getStats, refetchInterval: 10000 })

  const servedRate = data && data.callsWeek > 0 ? data.servedWeek / data.callsWeek : 0
  const topMax = Math.max(1, ...(data?.topTables.map((t) => t.visits) ?? [1]))
  const segments = (data?.topTables ?? []).map((t, i) => ({
    label: t.tableLabel.replace(/^T/i, ''),
    value: t.visits,
    color: SEG[i % SEG.length],
  }))
  const totalVisits = segments.reduce((s, x) => s + x.value, 0)
  const hoursArr = Array<number>(24).fill(0)
  for (const h of data?.callsByHour ?? []) {
    if (h.hour >= 0 && h.hour < 24) hoursArr[h.hour] = h.calls
  }

  return (
    <div className="app app-wide">
      <header className="nav">
        <div className="nav-row">
          <span className="kicker">Le Jardin · Manager</span>
          <span className="avatar">M</span>
        </div>
        <h1 className="title">Overview</h1>
        {data && (
          <p className="mgr-lead">
            <b>{data.callsWeek}</b> calls this week, answered in{' '}
            <b className="hl">{fmtDuration(data.avgResponseSeconds)}</b> on average —{' '}
            <b className="hl-green">{Math.round(servedRate * 100)}%</b> served.
          </p>
        )}
      </header>

      <main className="main mgr-main">
        {isLoading || !data ? (
          <div className="empty">Loading…</div>
        ) : (
          <>
            <div className="charts">
              <section className="card">
                <div className="card-top">
                  <span className="card-title">Response rate</span>
                  <span className="card-sub">served vs. all calls · 7d</span>
                </div>
                <Ring pct={servedRate} center={`${Math.round(servedRate * 100)}%`} caption="served" />
                <div className="pillrow">
                  <span className="pill"><b>{data.openCalls}</b> open now</span>
                  <span className="pill"><b>{data.callsToday}</b> today</span>
                </div>
              </section>

              <section className="card">
                <div className="card-top">
                  <span className="card-title">Visits by table</span>
                  <span className="card-sub">where guests scan · 7d</span>
                </div>
                <div className="donut-wrap">
                  <Donut
                    segments={segments}
                    centerNum={String(totalVisits)}
                    centerCap="visits"
                  />
                  <ul className="legend">
                    {segments.map((s) => (
                      <li key={s.label}>
                        <i style={{ background: s.color }} />
                        <span className="lg-name">Table {s.label}</span>
                        <span className="lg-val">{s.value}</span>
                      </li>
                    ))}
                    {segments.length === 0 && <li className="lg-empty">No visits yet.</li>}
                  </ul>
                </div>
              </section>
            </div>

            <section className="card">
              <div className="card-top">
                <span className="card-title">Busiest hours</span>
                <span className="card-sub">
                  {data.busiestHour >= 0 ? `peak ${fmtHour(data.busiestHour)}` : 'no calls yet'}
                </span>
              </div>
              <div className="clock-wrap">
                <BusyClock hours={hoursArr} peak={data.busiestHour} />
                <div className="clock-read">
                  <div className="clock-big">{fmtHour(data.busiestHour)}</div>
                  <div className="clock-note">{data.busiestHourCalls} calls at peak</div>
                  <div className="clock-foot">Each spoke is one hour · length = calls</div>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="card-top">
                <span className="card-title">Busiest tables</span>
                <span className="card-sub">by visits · 7d</span>
              </div>
              {segments.length === 0 ? (
                <div className="empty">No visits yet.</div>
              ) : (
                <ul className="ranks">
                  {data.topTables.map((t, i) => {
                    const label = t.tableLabel.replace(/^T/i, '')
                    return (
                      <li key={t.tableLabel}>
                        <span className="rank-dot" style={{ background: SEG[i % SEG.length] }}>{label}</span>
                        <div className="rank-body">
                          <div className="rank-head">
                            <span className="rank-name">Table {label}</span>
                            <span className="rank-val">{t.visits} visits · {t.calls} calls</span>
                          </div>
                          <div className="bar">
                            <span style={{ width: `${(t.visits / topMax) * 100}%`, background: SEG[i % SEG.length] }} />
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
