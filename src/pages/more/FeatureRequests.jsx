import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import { loadClaude } from '../../lib/claudeChats.js'
import { useApp } from '../../App.jsx'
import ClaudeBox from '../../components/ClaudeBox.jsx'

const STAGES = [{ id: 'new', label: 'New' }, { id: 'planned', label: 'Planned' }, { id: 'done', label: 'Done' }]
const LABEL = Object.fromEntries(STAGES.map((s) => [s.id, s.label]))
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

// Ideas for Dialbase. The same list shows whichever organisation you're in.
export default function FeatureRequests() {
  const { notify } = useApp()
  const [rows, setRows] = useState(null)
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [stage, setStage] = useState('open')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [claude, setClaude] = useState(null) // { ready, chats }, or null if this person can't use it

  useEffect(() => { api.listFeatures().then(setRows).catch((e) => setError(e.message)) }, [])
  useEffect(() => { loadClaude().then(setClaude, () => {}) }, [])

  async function run(fn) {
    setBusy(true); setError('')
    try { await fn(); return true } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }
  const add = (e) => {
    e.preventDefault()
    run(async () => {
      const row = await api.addFeature({ title: title.trim(), details: details.trim() || null })
      setRows([row, ...rows]); setTitle(''); setDetails(''); setStage((s) => (s === 'open' || s === 'new' ? s : 'open')); notify('Request added')
    })
  }
  const change = (id, patch) => run(async () => { await api.updateFeature(id, patch); setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r))) })
  const remove = (r) => window.confirm(`Delete "${r.title}"?`) && run(async () => { await api.deleteFeature(r.id); setRows((rs) => rs.filter((x) => x.id !== r.id)) })

  if (!rows) return error ? <div className="error">{error}</div> : <div className="loading">Loading…</div>

  const open = rows.filter((r) => r.status !== 'done')
  const shown = stage === 'open' ? open : rows.filter((r) => r.status === stage)
  const copy = () => navigator.clipboard.writeText(shown.map((r) => `- ${r.title}${r.details ? `\n  ${r.details.replace(/\n/g, '\n  ')}` : ''}`).join('\n'))
    .then(() => notify(`${shown.length} ${shown.length === 1 ? 'request' : 'requests'} copied`), () => setError('Couldn\'t copy. Your browser blocked it.'))

  return (
    <div className="stack">
      <form className="card stack" style={{ gap: 12 }} onSubmit={add}>
        <label className="field"><span>What would you like Dialbase to do?</span>
          <input className="input" required maxLength={200} placeholder="e.g. Send a text after a missed call" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field"><span>Details (optional)</span>
          <textarea className="input" maxLength={5000} placeholder="Where it should go, and what it would help with" value={details} onChange={(e) => setDetails(e.target.value)} /></label>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn primary" disabled={busy || !title.trim()}>Add request</button></div>
      </form>

      {error && <div className="error" role="alert">{error}</div>}

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="chips">
          <button className={`chip ${stage === 'open' ? 'on' : ''}`} aria-pressed={stage === 'open'} onClick={() => setStage('open')}>Open {open.length}</button>
          {STAGES.map((s) => <button key={s.id} className={`chip ${stage === s.id ? 'on' : ''}`} aria-pressed={stage === s.id} onClick={() => setStage(s.id)}>{s.label} {rows.filter((r) => r.status === s.id).length}</button>)}
        </div>
        {shown.length > 0 && <button className="btn sm" onClick={copy}>Copy list</button>}
      </div>

      {!shown.length && <div className="card empty"><p className="small muted">{rows.length ? 'Nothing here.' : 'No requests yet. Add your first idea above.'}</p></div>}
      {shown.map((r) => (editing?.id === r.id ? (
        <form key={r.id} className="card stack" style={{ gap: 12 }} onSubmit={async (e) => { e.preventDefault(); if (await change(r.id, { title: editing.title.trim(), details: editing.details.trim() || null })) setEditing(null) }}>
          <input className="input" required maxLength={200} autoFocus aria-label="Request" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          <textarea className="input" maxLength={5000} aria-label="Details" value={editing.details} onChange={(e) => setEditing({ ...editing, details: e.target.value })} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost sm" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn primary sm" disabled={busy || !editing.title.trim()}>Save</button>
          </div>
        </form>
      ) : (
        <div key={r.id} className="card stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap', gap: 12 }}>
            <h2 className="section-title" style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{r.title}</h2>
            <select className="input" style={{ width: 'auto', flex: 'none' }} aria-label={`Status of ${r.title}`} disabled={busy} value={r.status} onChange={(e) => change(r.id, { status: e.target.value })}>
              {STAGES.map((s) => <option key={s.id} value={s.id}>{LABEL[s.id]}</option>)}
            </select>
          </div>
          {r.details && <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.details}</p>}
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="caption">Added {fmt(r.created_at)}</span>
            <span className="row" style={{ gap: 4 }}>
              <button className="btn ghost sm" onClick={() => setEditing({ id: r.id, title: r.title, details: r.details || '' })}>Edit</button>
              <button className="btn ghost sm" disabled={busy} onClick={() => remove(r)}>Delete</button>
            </span>
          </div>
          {claude && <ClaudeBox request={r} ready={claude.ready} chats={claude.chats.filter((c) => c.request_id === r.id)}
            onSent={(chat) => { setClaude((s) => ({ ...s, chats: [chat, ...s.chats] })); notify('Claude has started') }} />}
        </div>
      )))}
    </div>
  )
}
