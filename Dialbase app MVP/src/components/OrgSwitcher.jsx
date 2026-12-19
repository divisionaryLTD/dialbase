import { useEffect, useRef, useState } from 'react'
import { useApp } from '../App.jsx'

// The organisation selector under the logo. Organisations are always viewed one at a time.
export default function OrgSwitcher({ compact = false }) {
  const { orgs, org, switchOrg, createOrg } = useApp()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const current = orgs.find((o) => o.id === org)

  return (
    <div className={`org ${compact ? 'compact' : ''}`} ref={ref}>
      <button className="org-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open}>
        <span className="org-text">
          {!compact && <span className="caption">Organisation</span>}
          <span className="org-name">{current?.name || 'Choose…'}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
      </button>
      {open && (
        <div className="org-menu" role="menu">
          {orgs.map((o) => (
            <button key={o.id} role="menuitemradio" aria-checked={o.id === org} className={o.id === org ? 'on' : ''}
              onClick={() => { setOpen(false); if (o.id !== org) switchOrg(o.id) }}>
              <span className="org-dot">{o.name.slice(0, 1).toUpperCase()}</span>{o.name}
              {o.id === org && <span className="org-tick" aria-hidden="true">✓</span>}
            </button>
          ))}
          <div className="org-sep" />
          <button role="menuitem" onClick={() => { setOpen(false); setAdding(true) }}>+ New organisation</button>
        </div>
      )}
      {adding && <NewOrgModal onCancel={() => setAdding(false)} onCreate={async (name) => { await createOrg(name); setAdding(false) }} />}
    </div>
  )
}

export function NewOrgModal({ onCancel, onCreate }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await onCreate(name) } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" style={{ maxWidth: 440 }} onSubmit={submit}>
        <div>
          <h2 className="section-title">New organisation</h2>
          <p className="small muted">Each organisation has its own networks, records, calls and calling rules.</p>
        </div>
        <label className="field"><span>Organisation name</span><input className="input" autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Easy Repair" /></label>
        {error && <div className="error">{error}</div>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy || !name.trim()}>Create</button>
        </div>
      </form>
    </div>
  )
}
