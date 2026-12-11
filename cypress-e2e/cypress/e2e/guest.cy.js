const VENUE = 'demo-venue'

const slow = Cypress.config('isInteractive') ? 900 : 0
const pause = () => { if (slow) cy.wait(slow) }

describe('Restaurant Service — guest screen', () => {
  it('a guest raises a call and sees a waiter is on the way', () => {
    const n = 100 + Math.floor(Math.random() * 800)
    const table = 'T' + n

    pause()
    cy.visit(`/t/${n}`)
    pause()
    cy.contains('button', 'Call a waiter').click()
    cy.contains('Waiter notified').should('be.visible')

    // A waiter accepts — the other side, driven via the API.
    pause()
    cy.request(`/v1/venues/${VENUE}/calls`).then((res) => {
      const call = res.body.calls.find((c) => c.tableLabel === table)
      expect(call, 'the guest call should be waiting on the floor').to.exist
      cy.request({ method: 'POST', url: `/v1/venues/${VENUE}/calls/${call.id}:accept`, body: { waiter_name: 'Ama' } })
    })

    // The guest screen flips, live.
    cy.contains('is coming', { timeout: 12000 }).should('be.visible')
    pause()
  })
})
