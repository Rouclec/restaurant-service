import WaiterScreen from './WaiterScreen'
import CustomerScreen from './CustomerScreen'
import ManagerScreen from './ManagerScreen'

// Tiny path-based routing — no router dependency.
//   /t/7      → the guest screen for table 7 (what a table QR encodes)
//   /manager  → the manager stats dashboard
//   /         → the waiter floor screen
export default function App() {
  const path = window.location.pathname
  const m = path.match(/^\/t\/([^/]+)\/?$/)
  if (m) return <CustomerScreen table={decodeURIComponent(m[1])} />
  if (path.replace(/\/$/, '') === '/manager') return <ManagerScreen />
  return <WaiterScreen />
}
