import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import { acceptCall, serveCall, type ServiceCall } from './api'
import { useCalls } from './useCalls'

const WAITER = 'Ama'

const svg = (inner: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {inner}
  </svg>
)
const Icon = {
  clock: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  check: svg(<path d="M20 6 9 17l-5-5" />),
  checkCircle: svg(<><circle cx="12" cy="12" r="10" /><path d="m8 12 3 3 5-6" /></>),
  plus: svg(<><path d="M12 5v14" /><path d="M5 12h14" /></>),
  floor: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  pass: svg(<><path d="M3 2v7a2 2 0 0 0 4 0V2" /><path d="M5 2v20" /><path d="M15 2v9c0 2 4 2 4-2V2" /><path d="M17 11v11" /></>),
  settings: svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>),
}

function tileLabel(label: string) {
  const n = label.replace(/\D/g, '')
  return n ? n.padStart(2, '0').slice(-2) : label.slice(0, 2).toUpperCase()
}

function elapsed(fromISO: string, now: number) {
  const s = Math.max(0, Math.floor((now - new Date(fromISO).getTime()) / 1000))
  return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`
}

// Kitchen-display urgency: how long a call has been waiting.
type Level = 'fresh' | 'due' | 'late'
const WAIT_DUE = 120 // 2 min → getting impatient
const WAIT_LATE = 300 // 5 min → overdue
function waitLevel(c: ServiceCall, now: number): Level {
  const s = (now - new Date(c.createdAt).getTime()) / 1000
  return s >= WAIT_LATE ? 'late' : s >= WAIT_DUE ? 'due' : 'fresh'
}

// One card per call, color-coded by status and advanced to its next state
// (waiting → Accept → Done), like an orders-monitoring board.
function CallCard({ c, now, level, onAccept, onServe, pending }: {
  c: ServiceCall
  now: number
  level: Level | 'ok'
  onAccept: () => void
  onServe: () => void
  pending: boolean
}) {
  const waiting = c.status === 'waiting'
  const badge = !waiting
    ? { cls: 'ok', label: 'Accepted' }
    : level === 'late'
      ? { cls: 'late', label: 'Overdue' }
      : { cls: 'wait', label: 'Waiting' }
  return (
    <div className={`cell lvl-${waiting ? level : 'ok'}`}>
      <div className={`tile ${waiting ? level : 'ok'}`}>{tileLabel(c.tableLabel)}</div>
      <div className="col">
        <div className="t-row">
          <span className="t">Table {c.tableLabel.replace(/^T/i, '')}</span>
          <span className={`badge badge-${badge.cls}`}>{badge.label}</span>
        </div>
        {waiting ? (
          <div className={`s wait-${level}`}>
            {Icon.clock} waiting {elapsed(c.createdAt, now)}
            {level === 'late' ? ' · overdue' : ''}
          </div>
        ) : (
          <div className="s">{Icon.check} accepted by {c.acceptedBy || '—'} · {elapsed(c.acceptedAt || c.createdAt, now)} ago</div>
        )}
      </div>
      {waiting ? (
        <button className="cap" onClick={onAccept} disabled={pending}>{pending ? 'Accepting…' : 'Accept'}</button>
      ) : (
        <button className="cap cap-done" onClick={onServe} disabled={pending}>{pending ? 'Serving…' : 'Done'}</button>
      )}
    </div>
  )
}

export default function WaiterScreen() {
  const { data: calls = [], connected } = useCalls()
  const [tab, setTab] = useState<'active' | 'waiting' | 'accepted'>('waiting')
  const [now, setNow] = useState(() => Date.now())
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const waiting = useMemo(
    () => calls.filter((c) => c.status === 'waiting').sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [calls],
  )
  const claimed = useMemo(
    () => calls.filter((c) => c.status === 'accepted').sort((a, b) => (b.acceptedAt ?? '').localeCompare(a.acceptedAt ?? '')),
    [calls],
  )

  const accept = useMutation({
    mutationFn: (id: string) => acceptCall(id, WAITER),
    onError: (err: unknown) => {
      const status = (err as { status?: number })?.status
      flash(status === 400 || status === 412 ? 'That call was just taken' : 'Could not accept')
    },
  })
  const serve = useMutation({
    mutationFn: (id: string) => serveCall(id),
    onError: () => flash('Could not mark served'),
  })
  function flash(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  // Status "tabs" like an orders monitor; Active aggregates the open states.
  const active = [...waiting, ...claimed]
  const list = tab === 'waiting' ? waiting : tab === 'accepted' ? claimed : active
  const emptyText =
    tab === 'accepted' ? 'No accepted calls.' : tab === 'active' ? 'No active calls.' : 'No calls waiting.'

  return (
    <div className="app app-wide app-rail">
      <div className="shell">
      <header className="nav">
        <div className="nav-row">
          <span className="kicker"><span className={`live ${connected ? 'on' : ''}`} /> Le Jardin · Floor</span>
          <div className="nav-actions">
            <span className="avatar">{WAITER[0]}</span>
          </div>
        </div>
        <h1 className="title">Service</h1>
        <div className="seg">
          <button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>
            Active <span className="count">{active.length}</span>
          </button>
          <button className={tab === 'waiting' ? 'on' : ''} onClick={() => setTab('waiting')}>
            Waiting <span className="count">{waiting.length}</span>
          </button>
          <button className={tab === 'accepted' ? 'on' : ''} onClick={() => setTab('accepted')}>
            Accepted <span className="count">{claimed.length}</span>
          </button>
        </div>
      </header>

      <main className="main">
        {list.length === 0 ? (
          <div className="empty">{emptyText}</div>
        ) : (
          <div className="group">
            {list.map((c) => (
              <CallCard
                key={c.id}
                c={c}
                now={now}
                level={c.status === 'waiting' ? waitLevel(c, now) : 'ok'}
                onAccept={() => accept.mutate(c.id)}
                onServe={() => serve.mutate(c.id)}
                pending={
                  (accept.isPending && accept.variables === c.id) ||
                  (serve.isPending && serve.variables === c.id)
                }
              />
            ))}
          </div>
        )}
      </main>
      </div>

      <nav className="tabbar">
        <div className="rail-brand">
          <span className="rail-logo">LJ</span>
          <span className="rail-name">Le Jardin</span>
        </div>
        <button className="tab on">{Icon.floor}<span>Floor</span></button>
        <button className="tab">{Icon.pass}<span>Pass</span></button>
        <button className="tab">{Icon.settings}<span>Settings</span></button>
      </nav>

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
