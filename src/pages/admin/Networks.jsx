import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { FIELD_TYPES, starterServices, UK_POSTCODE_AREAS, expandTargets, isNational } from '../../lib/constants.js'
import { IconPlus } from '../../components/Icons.jsx'
import TagInput from '../../components/TagInput.jsx'
import { useApp } from '../../App.jsx'

// Networks & coverage: each network is a service type you're building coverage for.
export default function Networks() {
  const { refreshNetworks, notify } = useApp()
  const [s, setS] = useState(null)
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => { api.stats().then(setS).catch((e) => setError(e.message)) }, [tick])
  const reload = () => { setTick((t) => t + 1); refreshNetworks() }

  if (error) return <div className="error">{error}</div>
  if (!s) return <div className="loading">Loading…</div>

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="small muted" style={{ maxWidth: 620 }}>A network is one service type you're building coverage for. Give it target postcode districts or areas (or go National); a target counts as covered once a business in that network that covers it has joined.</p>
        <button className="btn" onClick={() => setEditing({})}><IconPlus />New network</button>
      </div>

      {s.networks.length === 0 ? (
        <div className="card empty">
          <h2 className="section-title">No networks yet</h2>
          <p className="small muted" style={{ maxWidth: 420 }}>Create one for each service type you're recruiting for, like Plumbing or Electrical. Records can sit in several networks.</p>
          <button className="btn primary" onClick={() => setEditing({})}><IconPlus />New network</button>
        </div>
      ) : (
        <div className="net-grid">
          {s.networks.map((n) => (
            <div key={n.id} className="card stack" style={{ gap: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 className="section-title">{n.name}</h2>
                <button className="btn ghost sm" onClick={() => setEditing(n)}>Edit</button>
              </div>
              {n.targets ? (
                <>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="stat" style={{ fontSize: 24, lineHeight: '28px' }}>{n.pct}%</span>
                    <span className="small muted">{isNational(n.target_areas) ? 'National · ' : ''}{n.covered} of {n.targets} {n.targets === 1 ? 'target' : 'targets'} covered</span>
                  </div>
                  <div className="bar"><i style={{ width: `${n.pct}%` }} /></div>
                  <div className="area-grid">
                    {n.areas.map((a) => (
                      <Link key={a.area} to={`/admin?network=${n.id}&district=${a.area}`} className={`area ${a.covered ? 'covered' : a.inProgress ? 'progress' : ''}`}
                        title={a.covered ? `${a.joined} joined` : a.inProgress ? `${a.inProgress} in progress` : 'No one yet'}>
                        {a.area}
                      </Link>
                    ))}
                  </div>
                </>
              ) : <p className="small muted">No target districts yet. Edit the network to add some.</p>}
              <div className="row small muted" style={{ gap: 16 }}>
                <Link to={`/admin?network=${n.id}`}>{n.records} {n.records === 1 ? 'record' : 'records'}</Link>
                <span>{n.joined} joined</span>
                <span>{n.services.length} services</span>
                <span>{(n.fields || []).length} fields</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {s.networks.length > 0 && (
        <div className="row caption" style={{ gap: 16 }}>
          <span className="row" style={{ gap: 6 }}><span className="area covered legend" />Covered</span>
          <span className="row" style={{ gap: 6 }}><span className="area progress legend" />In progress</span>
          <span className="row" style={{ gap: 6 }}><span className="area legend" />Gap</span>
          {s.unassigned > 0 && <Link to="/admin">{s.unassigned} records aren't in a network yet</Link>}
        </div>
      )}

      {editing && (
        <NetworkForm network={editing} onCancel={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); notify(msg); reload() }} />
      )}
    </div>
  )
}

function NetworkForm({ network, onCancel, onSaved }) {
  const [n, setN] = useState({ name: '', services: [], target_areas: [], fields: [], ...network })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isNew = !network.id

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await api.saveNetwork(n); onSaved(isNew ? 'Network created' : 'Network saved') } catch (err) { setError(err.message); setBusy(false) }
  }
  async function remove() {
    if (!window.confirm(`Delete the ${network.name} network? Records stay, but they'll no longer be in it.`)) return
    await api.deleteNetwork(network.id); onSaved('Network deleted')
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal wide" onSubmit={submit}>
        <h2 className="section-title">{isNew ? 'New network' : `Edit ${network.name}`}</h2>
        <label className="field"><span>Name</span><input className="input" required autoFocus={isNew} value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} placeholder="e.g. Plumbing" /></label>
        <div className="field"><span>Services</span>
          <p className="caption">This network's own list. Suggestions appear for common trades.</p>
          <TagInput label="Services" value={n.services} onChange={(services) => setN({ ...n, services })} placeholder="Type a service and press Enter" suggestions={starterServices(n.name)} />
        </div>
        <div className="field"><span>Target districts</span>
          <p className="caption">Postcode districts (PO19, TS12) or whole areas (PO, BN) you want covered. Paste a list separated by commas or spaces, or type "National" for every UK postcode area.</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn sm" disabled={isNational(n.target_areas)}
              onClick={() => setN({ ...n, target_areas: expandTargets([...n.target_areas, 'NATIONAL']) })}>
              National (all {UK_POSTCODE_AREAS.length} postcode areas)
            </button>
            {n.target_areas.length > 0 && (
              <button type="button" className="btn ghost sm" onClick={() => setN({ ...n, target_areas: [] })}>Clear all</button>
            )}
            {isNational(n.target_areas) && <span className="caption">National: every UK postcode area is targeted.</span>}
          </div>
          <TagInput label="Target districts" upper value={n.target_areas} onChange={(t) => setN({ ...n, target_areas: expandTargets(t) })} placeholder="e.g. PO19, PO20, TS12 or National" />
        </div>
        <FieldsEditor fields={n.fields} onChange={(fields) => setN({ ...n, fields })} />
        {error && <div className="error">{error}</div>}
        <div className="row">
          {!isNew && <button type="button" className="btn ghost" onClick={remove}>Delete network</button>}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy || !n.name.trim()}>Save</button>
        </div>
      </form>
    </div>
  )
}

let tmp = 0
function FieldsEditor({ fields, onChange }) {
  const set = (i, patch) => onChange(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  const move = (i, d) => { const a = [...fields]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a) }
  const add = () => onChange([...fields, { id: `new-${++tmp}`, label: '', type: 'text', options: [], ask_on_call: true, required_to_verify: false }])
  return (
    <div className="field"><span>Record fields</span>
      <p className="caption">Questions specific to this network. "Ask on call" shows a question on the call screen; "Required to verify" must be answered before a record can be Verified.</p>
      <div className="stack" style={{ gap: 8 }}>
        {fields.map((f, i) => (
          <div key={f.id} className="field-row">
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <input className="input" style={{ flex: 1 }} aria-label="Question" placeholder="Question, e.g. Gas Safe registered?" required value={f.label} onChange={(e) => set(i, { label: e.target.value })} />
              <select className="input" style={{ width: 150, flex: 'none' }} aria-label="Answer type" value={f.type} onChange={(e) => set(i, { type: e.target.value })}>
                {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            {(f.type === 'choice' || f.type === 'company_list') && (
              <TagInput label="Options" value={f.options || []} onChange={(options) => set(i, { options })}
                placeholder={f.type === 'choice' ? 'Choices, e.g. Yes, No, Not sure' : 'Known companies (suggested when answering)'} />
            )}
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: 16 }}>
                <label className="check small"><input type="checkbox" checked={!!f.ask_on_call} onChange={(e) => set(i, { ask_on_call: e.target.checked })} />Ask on call</label>
                <label className="check small"><input type="checkbox" checked={!!f.required_to_verify} onChange={(e) => set(i, { required_to_verify: e.target.checked })} />Required to verify</label>
              </div>
              <div className="row" style={{ gap: 4 }}>
                <button type="button" className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className="btn ghost sm" disabled={i === fields.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className="btn ghost sm" onClick={() => onChange(fields.filter((_, j) => j !== i))}>Remove</button>
              </div>
            </div>
          </div>
        ))}
        <div><button type="button" className="btn sm" onClick={add}><IconPlus />Add field</button></div>
      </div>
    </div>
  )
}
