import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listActive, VENUE, type ServiceCall } from './api'

// useCalls loads the active calls once, then keeps them live via the venue's
// SSE stream: every call.created / call.accepted event is merged into the
// TanStack Query cache, so the screen updates the instant the server does.
export function useCalls() {
  const qc = useQueryClient()
  const [connected, setConnected] = useState(false)

  const query = useQuery({ queryKey: ['calls'], queryFn: listActive })

  useEffect(() => {
    const es = new EventSource(`/v1/events?venue=${VENUE}`)
    es.onopen = () => setConnected(true)
    es.onerror = () => setConnected(false)
    es.onmessage = (e) => {
      let payload: { type: string; call: ServiceCall }
      try {
        payload = JSON.parse(e.data)
      } catch {
        return
      }
      const call = payload.call
      if (!call) return
      qc.setQueryData<ServiceCall[]>(['calls'], (prev = []) => {
        const others = prev.filter((c) => c.id !== call.id)
        return [...others, call]
      })
    }
    return () => es.close()
  }, [qc])

  return { ...query, connected }
}
