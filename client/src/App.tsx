import WaiterScreen from './WaiterScreen'
import CustomerScreen from './CustomerScreen'

// Tiny path-based routing — no router dependency.
//   /t/7   → the guest screen for table 7 (what a table QR encodes)
//   /      → the waiter floor screen
export default function App() {
  const m = window.location.pathname.match(/^\/t\/([^/]+)\/?$/)
  if (m) return <CustomerScreen table={decodeURIComponent(m[1])} />
  return <WaiterScreen />
}
