import { useState } from 'react'
import { api } from '../lib/api.js'
import { useApp } from '../App.jsx'

// First sign-in: create the first organisation.
export default function Setup() {
  const { createOrg } = useApp()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await createOrg(name) } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <img className="logo" src="/logo.svg" alt="Dialbase" />
        <div>
          <h1 className="section-title">Set up your organisation</h1>
          <p className="small muted">An organisation holds its own networks, records, calls and calling rules. You can add more later from the selector under the logo.</p>
        </div>
        <label className="field"><span>Organisation name</span>
          <input className="input" autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Easy Repair" />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy || !name.trim()}>Create organisation</button>
        <button type="button" className="btn ghost block" onClick={() => api.signOut()}>Sign out</button>
      </form>
    </div>
  )
}
