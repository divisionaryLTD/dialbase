import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { STATUSES, STATUS_LABEL, districtOf } from '../lib/constants.js'
import TagInput from './TagInput.jsx'
import { useApp } from '../App.jsx'

const EMPTY = { business_name: '', contact_name: '', phone: '', email: '', postcode: '', areas: [], networks: [], notes: '', status: 'new', tps_checked: false, on_tps: false, consent: false }

export default function RecordForm({ initial, onSave, onCancel, title = 'Add record' }) {
  const { networks } = useApp()
  const [r, setR] = useState({ ...EMPTY, ...initial })
  const [dups, setDups] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setR({ ...r, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  // Duplicate check on business name, across every record in this organisation.
  useEffect(() => {
    setDups([])
    const t = setTimeout(() => { api.findDuplicates(r.business_name, initial?.id).then(setDups).catch(() => setDups([])) }, 300)
    return () => clearTimeout(t)
  }, [r.business_name, initial?.id])

  const link = (id) => r.networks.find((l) => l.network_id === id)
  const toggleNetwork = (id) => setR({ ...r, networks: link(id) ? r.networks.filter((l) => l.network_id !== id) : [...r.networks, { network_id: id, services: [] }] })
  const toggleService = (id, svc) => setR({
    ...r, networks: r.networks.map((l) => (l.network_id !== id ? l : { ...l, services: l.services.includes(svc) ? l.services.filter((x) => x !== svc) : [...l.services, svc] })),
  })

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await onSave({ ...r, postcode: r.postcode?.toUpperCase() }) } catch (err) { setError(err.message); setBusy(false) }
  }

  const home = districtOf(r.postcode)

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal wide" onSubmit={submit}>
        <h2 className="section-title">{title}</h2>

        <div className="form-grid">
          <label className="field full"><span>Business name</span><input className="input" required autoFocus value={r.business_name} onChange={set('business_name')} /></label>
          {dups.length > 0 && (
            <div className="dup full">Possible duplicate: {dups.map((d, i) => (
              <span key={d.id}>{i ? ', ' : ''}<Link to={`/admin/records/${d.id}`} onClick={onCancel}>{d.business_name}</Link> ({STATUS_LABEL[d.status]})</span>
            ))}. Check before saving a second copy.</div>
          )}
          <label className="field"><span>Contact name</span><input className="input" value={r.contact_name || ''} onChange={set('contact_name')} /></label>
          <label className="field"><span>Phone number</span><input className="input" type="tel" value={r.phone || ''} onChange={set('phone')} /></label>
          <label className="field"><span>Email</span><input className="input" type="email" value={r.email || ''} onChange={set('email')} /></label>
          <label className="field"><span>Business postcode</span><input className="input" value={r.postcode || ''} onChange={set('postcode')} /></label>
        </div>

        <div className="field"><span>Networks and services</span>
          {networks.length === 0 ? (
            <p className="small muted">No networks yet. <Link to="/admin/networks" onClick={onCancel}>Create one</Link> to group records by service type.</p>
          ) : (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
              {networks.map((n) => {
                const l = link(n.id)
                return (
                  <div key={n.id} className={`net-pick ${l ? 'on' : ''}`}>
                    <label className="check" style={{ fontWeight: 600 }}><input type="checkbox" checked={!!l} onChange={() => toggleNetwork(n.id)} />{n.name}</label>
                    {l && (n.services.length ? (
                      <div className="chips">
                        {n.services.map((svc) => (
                          <button type="button" key={svc} className={`chip ${l.services.includes(svc) ? 'on' : ''}`} aria-pressed={l.services.includes(svc)} onClick={() => toggleService(n.id, svc)}>{svc}</button>
                        ))}
                      </div>
                    ) : <span className="caption">This network has no services listed yet.</span>)}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="field"><span>Areas covered</span>
          <p className="caption">Postcode districts this business works in. Used for network completion.</p>
          <TagInput label="Areas covered" upper value={r.areas || []} onChange={(areas) => setR({ ...r, areas })} placeholder="e.g. PO19, PO20"
            suggestions={home && !(r.areas || []).includes(home) ? [home] : []} />
        </div>

        <div className="form-grid">
          <label className="field"><span>Status</span>
            <select className="input" value={r.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          </label>
          <div className="stack" style={{ gap: 2, justifyContent: 'flex-end' }}>
            <label className="check"><input type="checkbox" checked={r.tps_checked} onChange={set('tps_checked')} />Checked against TPS/CTPS</label>
            <label className="check"><input type="checkbox" checked={r.on_tps} onChange={set('on_tps')} />On TPS/CTPS (never call)</label>
            <label className="check"><input type="checkbox" checked={r.consent} onChange={set('consent')} />Has consented to contact</label>
          </div>
          <label className="field full"><span>Notes</span><textarea className="input" value={r.notes || ''} onChange={set('notes')} /></label>
        </div>

        {error && <div className="error">{error}</div>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy}>Save</button>
        </div>
      </form>
    </div>
  )
}
