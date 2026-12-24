import { Link } from 'react-router-dom'
import { api, DEMO } from '../../lib/api.js'
import { useApp } from '../../App.jsx'

export default function Settings() {
  const { session } = useApp()
  return (
    <div className="stack">
      <div className="card stack">
        <h2 className="section-title">Account</h2>
        <p className="small">Signed in as <b>{session.user?.email}</b>{DEMO ? ' (demo)' : ''}</p>
        <div><button className="btn" onClick={() => api.signOut()}>Sign out</button></div>
      </div>
      <div className="card stack">
        <h2 className="section-title">Calling rules</h2>
        <p className="small muted">Call hours, calling days and the TPS/CTPS check are in Compliance.</p>
        <div><Link className="btn" to="/more/compliance">Open Compliance</Link></div>
      </div>
      <div className="card stack">
        <h2 className="section-title">Notifications</h2>
        <p className="small muted">Callback reminders and your morning summary are in Notifications.</p>
        <div><Link className="btn" to="/more/notifications">Open Notifications</Link></div>
      </div>
      <p className="caption">Organisation profile, networks, services and record fields come in a later version.</p>
    </div>
  )
}
