// Package sse provides a tiny in-process pub/sub used to fan venue events
// out to connected Server-Sent-Events clients (waiter and customer screens).
package sse

import "sync"

// Broker fans already-encoded event payloads out to subscribers, keyed by
// venue so one venue's calls never leak to another's screens.
type Broker struct {
	mu   sync.RWMutex
	subs map[string]map[chan []byte]struct{}
}

func NewBroker() *Broker {
	return &Broker{subs: make(map[string]map[chan []byte]struct{})}
}

// Subscribe returns a channel of event payloads for a venue and a function
// that must be called to unsubscribe (idempotent).
func (b *Broker) Subscribe(venueID string) (<-chan []byte, func()) {
	ch := make(chan []byte, 16)

	b.mu.Lock()
	if b.subs[venueID] == nil {
		b.subs[venueID] = make(map[chan []byte]struct{})
	}
	b.subs[venueID][ch] = struct{}{}
	b.mu.Unlock()

	var once sync.Once
	unsubscribe := func() {
		once.Do(func() {
			b.mu.Lock()
			if set, ok := b.subs[venueID]; ok {
				delete(set, ch)
				if len(set) == 0 {
					delete(b.subs, venueID)
				}
			}
			b.mu.Unlock()
			close(ch)
		})
	}
	return ch, unsubscribe
}

// Publish delivers a payload to every current subscriber of a venue. A slow
// subscriber is skipped rather than allowed to block the publisher.
func (b *Broker) Publish(venueID string, payload []byte) {
	b.mu.RLock()
	defer b.mu.RUnlock()
	for ch := range b.subs[venueID] {
		select {
		case ch <- payload:
		default:
		}
	}
}
