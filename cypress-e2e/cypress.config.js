const { defineConfig } = require('cypress')

// Cypress drives the app at the venue server (API + UI) on :8080.
// Start it first:  make run   (or it's already running from `make e2e`).
module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://localhost:8080',
    supportFile: false,
    specPattern: 'cypress/e2e/**/*.cy.js',
    viewportWidth: 1200,
    viewportHeight: 800,
  },
})
