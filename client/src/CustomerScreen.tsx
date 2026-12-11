import { useEffect, useRef, useState } from 'react'
import { createCall, recordVisit, VENUE, type ServiceCall } from './api'

type Phase = 'idle' | 'calling' | 'waiting' | 'accepted'

const bell = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
)
const check = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6 9 17l-5-5" />
  </svg>
)

export default function CustomerScreen({ table }: { table: string }) {
  const num = table.replace(/^T/i, '')
  const [phase, setPhase] = useState<Phase>('idle')
  const [waiter, setWaiter] = useState('')
  const callId = useRef<string | null>(null)

  // Record a visit (scan) when the guest opens this table's page.
  useEffect(() => {
    void recordVisit('T' + num)
  }, [num])

  // Listen for our own call being accepted.
  useEffect(() => {
    const es = new EventSource(`/v1/events?venue=${VENUE}`)
    es.onmessage = (e) => {
      try {
        const { type, call } = JSON.parse(e.data) as { type: string; call: ServiceCall }
        if (call && call.id === callId.current && type === 'call.accepted') {
          setWaiter(call.acceptedBy || '')
          setPhase('accepted')
        }
      } catch {
        /* ignore */
      }
    }
    return () => es.close()
  }, [])

  async function call() {
    setPhase('calling')
    try {
      const c = await createCall('T' + num)
      callId.current = c.id
      setPhase('waiting')
    } catch {
      setPhase('idle')
    }
  }

  function reset() {
    callId.current = null
    setWaiter('')
    setPhase('idle')
  }

  return (
    <div className="cust">
      <div className="cust-top">
        <div className="cust-venue">Le Jardin</div>
        <div className="cust-table">Table {num}</div>
      </div>

      <div className="cust-mid">
        {(phase === 'idle' || phase === 'calling') && (
          <>
            <h1 className="cust-h">Anything you need?</h1>
            <p className="cust-sub">Tap below and a waiter will come to your table.</p>
            <button className="callbtn" onClick={call} disabled={phase === 'calling'}>
              {bell} {phase === 'calling' ? 'Calling…' : 'Call a waiter'}
            </button>
          </>
        )}

        {phase === 'waiting' && (
          <div className="statuscard">
            <div className="statusicon wait pulse">{bell}</div>
            <h2 className="cust-h" style={{ fontSize: '1.6rem' }}>Waiter notified</h2>
            <p className="cust-sub">Someone is on their way to Table {num}. Sit back.</p>
          </div>
        )}

        {phase === 'accepted' && (
          <div className="statuscard">
            <div className="statusicon ok">{check}</div>
            <h2 className="cust-h" style={{ fontSize: '1.6rem' }}>{waiter || 'A waiter'} is coming</h2>
            <p className="cust-sub">To Table {num}, right away.</p>
            <button className="linkbtn" onClick={reset}>Call again</button>
          </div>
        )}
      </div>

      <div className="cust-foot">Le Jardin · powered by Restaurant Service</div>
    </div>
  )
}
