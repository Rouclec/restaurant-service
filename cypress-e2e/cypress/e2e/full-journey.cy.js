const VENUE = 'demo-venue'

// In the interactive runner (`npm run open`) we pause between steps so you can
// watch each action; headless (`npm run run`) stays fast for CI.
const slow = Cypress.config('isInteractive') ? 900 : 0
const pause = () => { if (slow) cy.wait(slow) }

describe('Restaurant Service — full journey', () => {
  it('guest raises a call, the waiter sees it and accepts, and only one waiter can win', () => {
    const n = 10 + Math.floor(Math.random() * 89)

    // 1) Guest at the table raises a call.
    pause()
    cy.visit(`/t/${n}`)
    pause()
    cy.contains('button', 'Call a waiter').click()
    cy.contains('Waiter notified').should('be.visible')

    // 2) Over on the waiter floor, the call is waiting — accept it.
    pause()
    cy.visit('/')
    cy.contains('.cell', `Table ${n}`, { timeout: 10000 }).should('be.visible')
    pause()
    cy.contains('.cell', `Table ${n}`).within(() => cy.contains('button', 'Accept').click())

    // 3) It leaves "Waiting" and shows up under "Claimed".
    cy.contains('.cell', `Table ${n}`).should('not.exist')
    pause()
    cy.contains('button', 'Accepted').click()
    cy.contains('.cell', `Table ${n}`).should('be.visible').and('contain', 'accepted by')
    pause()

    // 3b) Waiter marks it served — it leaves the board.
    cy.contains('.cell', `Table ${n}`).within(() => cy.contains('button', 'Done').click())
    cy.contains('.cell', `Table ${n}`).should('not.exist')
    pause()

    // 4) Exactly one waiter can win a contested call.
    cy.request('POST', `/v1/venues/${VENUE}/calls`, { table_label: `T-race-${Date.now()}` }).then((res) => {
      const id = res.body.id
      cy.request({ method: 'POST', url: `/v1/venues/${VENUE}/calls/${id}:accept`, body: { waiter_name: 'Ama' }, failOnStatusCode: false })
        .its('status').should('eq', 200)
      cy.request({ method: 'POST', url: `/v1/venues/${VENUE}/calls/${id}:accept`, body: { waiter_name: 'Kojo' }, failOnStatusCode: false })
        .its('status').should('be.gte', 400)
    })
  })
})
