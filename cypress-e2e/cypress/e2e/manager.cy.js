const slow = Cypress.config('isInteractive') ? 900 : 0
const pause = () => { if (slow) cy.wait(slow) }

describe('Restaurant Service — manager dashboard', () => {
  it('records a visit and shows venue stats', () => {
    // Opening a table page records a visit (feeds the stats).
    pause()
    cy.visit('/t/55')
    cy.contains('button', 'Call a waiter').should('be.visible')

    // The manager dashboard renders the aggregates.
    pause()
    cy.visit('/manager')
    cy.contains('Overview').should('be.visible')
    cy.contains('Response rate')
    cy.contains('Visits by table')
    cy.contains('Busiest tables')
    cy.get('svg.gauge').should('be.visible')
    pause()
  })
})
