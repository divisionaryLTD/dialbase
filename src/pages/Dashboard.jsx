import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { OUTCOME_LABEL, STATUSES, STATUS_LABEL } from '../lib/constants.js'
import { fmtDateTime } from '../lib/util.js'
import { IconBack, IconPhone, IconPlus } from '../components/Icons.jsx'

// Dashboard: where the day's work happens. The switcher pages between views.
const VIEWS = [
  { id: 'today', title: 'Today' },
  { id: 'network', title: 'Network' },
  { id: 'pipeline', title: 'Pipeline' },
  { id: 'calls', title: 'Calls' },
]
const VIEW_KEY = 'dialbase-dash-view'

export default function Dashboard() {
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  const [view, setView] = useState(() => {
    try { return Math.max(0, VIEWS.findIndex((v) => v.id === localStorage.getItem(VIEW_KEY))) } catch { return 0 }
  })
  useEffect(() => { api.stats().then(setS).catch((e) => setError(e.message)) }, [])

  const go = (i) => {
    const n = (i + VIEWS.length) % VIEWS.length
    setView(n)
    try { localStorage.setItem(VIEW_KEY, VIEWS[n].id) } catch { /* storage off */ }
  }

  // Left/right arrow keys switch views, when not typing.
  useEffect(() => {
    function onKey(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft') go(view - 1)
      if (e.key === 'ArrowRight') go(view + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Swipe on touch screens.
  const touch = useRef(null)
  const onTouchStart = (e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY] }
  const onTouchEnd = (e) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current[0]
    const dy = e.changedTouches[0].clientY - touch.current[1]
    touch.current = null
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(view + (dx < 0 ? 1 : -1))
  }

  if (error) return <div className="page"><div className="error">{error}</div></div>
  if (!s) return <div className="loading">Loading…</div>

  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '')
  const V = VIEWS[view]

  return (
    <div className="page" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="page-head">
        <div>
          <div className="switcher">
            <h1 className="page-title" aria-live="polite">{V.title}</h1>
            <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <button className="switch-btn" onClick={() => go(view - 1)} aria-label={`Previous: ${VIEWS[(view + VIEWS.length - 1) % VIEWS.length].title}`}><IconBack /></button>
              <button className="switch-btn" onClick={() => go(view + 1)} aria-label={`Next: ${VIEWS[(view + 1) % VIEWS.length].title}`}><span style={{ display: 'flex', transform: 'scaleX(-1)' }}><IconBack /></span></button>
            </div>
            <div className="dots" role="tablist" aria-label="Dashboard views">
              {VIEWS.map((v, i) => (
                <button key={v.id} role="tab" aria-selected={i === view} aria-label={v.title} title={v.title} className={i === view ? 'on' : ''} onClick={() => go(i)} />
              ))}
            </div>
          </div>
          <p className="small muted" style={{ marginTop: 4 }}>{date}</p>
        </div>
        <Link className="btn primary" to="/admin?add=1"><IconPlus />Add record</Link>
      </div>

      {s.total === 0 ? (
        <div className="card empty">
          <h2 className="section-title">Add your first records</h2>
          <p className="small muted">Import a CSV of businesses, or add them one at a time in Admin. Then work through them from the queue here.</p>
          <div className="row"><Link className="btn primary" to="/admin?import=1">Import CSV</Link><Link className="btn" to="/admin?add=1">Add record</Link></div>
        </div>
      ) : V.id === 'today' ? <TodayView s={s} />
        : V.id === 'network' ? <NetworkView s={s} />
        : V.id === 'pipeline' ? <PipelineView s={s} />
        : <CallsView s={s} />}
    </div>
  )
}

// ---------------------------------------------------------------- Today
function TodayView({ s }) {
  const joined = s.byStatus.joined || 0
  const alerts = [
    s.missed && { tone: 'warn', text: `${s.missed} missed ${s.missed === 1 ? 'callback' : 'callbacks'}`, to: '/admin?status=callback' },
    s.stalled && { tone: 'warn', text: `${s.stalled} stalled ${s.stalled === 1 ? 'record' : 'records'} · no movement in 7 days`, to: '/admin' },
    s.drafts && { tone: '', text: `${s.drafts} draft ${s.drafts === 1 ? 'record' : 'records'} · missing contact details`, to: '/admin?draft=1' },
    (s.byStatus.joined || 0) > 0 && { tone: '', text: `${s.byStatus.joined} joined, not yet verified`, to: '/admin?status=joined' },
    (s.byStatus.interested || 0) > 0 && { tone: '', text: `${s.byStatus.interested} interested, ready to follow up`, to: '/admin?status=interested' },
  ].filter(Boolean)

  return (
    <>
      <div className="grid grid-4">
        <div className="card stat-card" style={{ gap: 8 }}>
          <span className="small muted">Network completion</span>
          {s.networks.length === 0 ? <Link className="small" to="/admin/networks">Create your first network</Link>
            : s.networks.slice(0, 3).map((n) => <NetBar key={n.id} n={n} />)}
        </div>
        <Stat label="Work queue" value={s.due} sub="ready to call now" />
        <Stat label="Ready to hand off" value={s.readyToHandOff} sub="verified records" to="/admin?status=verified" />
        <Stat label="Joined" value={joined + s.readyToHandOff} sub={`of ${s.total} records`} />
      </div>

      <div className="dash-cols">
        <section className="card" style={{ padding: 0 }}>
          <div className="card-head" style={{ padding: '14px 16px', margin: 0, borderBottom: '1px solid var(--border)' }}>
            <h2 className="section-title">Work queue</h2>
            <Link className={`btn sm ${s.due ? 'primary' : ''}`} to="/call"><IconPhone />Start queue</Link>
          </div>
          {s.queuePreview.length === 0 ? <p className="small muted" style={{ padding: 16 }}>Nothing due right now. New records and due callbacks appear here.</p> : (
            <div>
              {s.queuePreview.map((r) => (
                <RecordRow key={r.id} r={r} right={r.next_call_at ? `Due ${fmtDateTime(r.next_call_at)}` : 'First contact'} />
              ))}
              {s.due > s.queuePreview.length && <p className="caption" style={{ padding: '10px 16px' }}>+ {s.due - s.queuePreview.length} more</p>}
            </div>
          )}
        </section>
        <div className="stack">
          <section className="card stack" style={{ gap: 8 }}>
            <h2 className="section-title">Alerts</h2>
            {alerts.length === 0 ? <p className="small muted">All clear.</p> : alerts.map((a) => (
              <Link key={a.text} to={a.to} className={`alert ${a.tone}`}>{a.text}</Link>
            ))}
          </section>
          <section className="card stack" style={{ gap: 8 }}>
            <h2 className="section-title">Today's outcomes</h2>
            <OutcomeChips s={s} />
          </section>
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- Network
function NetworkView({ s }) {
  const withTargets = s.networks.filter((n) => n.targets)
  const targets = withTargets.reduce((a, n) => a + n.targets, 0)
  const covered = withTargets.reduce((a, n) => a + n.covered, 0)
  const pct = targets ? Math.round((covered / targets) * 100) : 0
  const gaps = withTargets.reduce((a, n) => a + n.gaps.length, 0)
  if (!s.networks.length) return (
    <div className="card empty">
      <h2 className="section-title">No networks yet</h2>
      <p className="small muted">Create a network for each service type you're recruiting for, with the districts you want covered.</p>
      <Link className="btn primary" to="/admin/networks">Set up networks</Link>
    </div>
  )
  return (
    <>
      <div className="grid grid-4">
        <Stat label="Overall completion" value={`${pct}%`} sub={`${covered} of ${targets} target districts covered`} />
        <Stat label="Networks" value={s.networks.length} sub={`${s.networks.filter((n) => n.pct === 100).length} complete`} />
        <Stat label="Gaps" value={gaps} sub="target districts with no one joined" />
        <Stat label="Not in a network" value={s.unassigned} sub="records to sort" />
      </div>
      <section className="card">
        <div className="card-head"><h2 className="section-title">Completion by network</h2><Link className="small" to="/admin/networks">Manage networks</Link></div>
        <div className="stack" style={{ gap: 14 }}>
          {s.networks.map((n) => (
            <div key={n.id} className="stack" style={{ gap: 6 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <Link to={`/admin?network=${n.id}`} style={{ color: 'inherit', fontWeight: 600 }}>{n.name}</Link>
                <span className="small muted">{n.targets ? `${n.covered} of ${n.targets} districts · ${n.pct}%` : 'No target districts'}</span>
              </div>
              <div className="bar"><i style={{ width: `${n.pct || 0}%` }} /></div>
              {n.gaps.length > 0 && <div className="caption">Gaps: {n.gaps.slice(0, 12).join(', ')}{n.gaps.length > 12 ? ` +${n.gaps.length - 12}` : ''}</div>}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

// ---------------------------------------------------------------- Pipeline
function PipelineView({ s }) {
  const [lists, setLists] = useState(null)
  useEffect(() => {
    Promise.all([api.listRecords({ status: 'interested', limit: 8 }), api.listRecords({ status: 'callback', limit: 50 })])
      .then(([interested, callbacks]) => setLists({
        interested: interested.slice(0, 8),
        callbacks: callbacks.filter((r) => r.next_call_at).sort((a, b) => a.next_call_at.localeCompare(b.next_call_at)).slice(0, 8),
      }))
      .catch(() => setLists({ interested: [], callbacks: [] }))
  }, [])
  const max = Math.max(1, ...STATUSES.map((st) => s.byStatus[st.id] || 0))
  return (
    <>
      <section className="card">
        <div className="card-head"><h2 className="section-title">Records by status</h2><span className="caption">{s.total} records</span></div>
        {STATUSES.map((st) => {
          const n = s.byStatus[st.id] || 0
          return (
            <Link key={st.id} to={`/admin?status=${st.id}`} className="district-row" style={{ gridTemplateColumns: '112px 1fr 48px', color: 'inherit', textDecoration: 'none' }}>
              <span className={`badge ${st.id}`} style={{ justifySelf: 'start' }}>{st.label}</span>
              <div className="bar"><i style={{ width: `${(n / max) * 100}%` }} /></div>
              <b style={{ textAlign: 'right' }}>{n}</b>
            </Link>
          )
        })}
      </section>
      <div className="grid grid-2">
        <ListCard title="Interested" empty="No one interested yet." rows={lists?.interested} more={`/admin?status=interested`}
          right={(r) => r.last_called_at ? `Last call ${fmtDateTime(r.last_called_at)}` : ''} />
        <ListCard title="Callbacks booked" empty="No callbacks booked." rows={lists?.callbacks} more={`/admin?status=callback`}
          right={(r) => fmtDateTime(r.next_call_at)} />
      </div>
    </>
  )
}

// ---------------------------------------------------------------- Calls
function CallsView({ s }) {
  const [calls, setCalls] = useState(null)
  useEffect(() => { api.recentCalls(20).then(setCalls).catch(() => setCalls([])) }, [])
  const positive = (s.outcomesToday.interested || 0) + (s.outcomesToday.joined || 0)
  const answered = s.callsToday - (s.outcomesToday.no_answer || 0) - (s.outcomesToday.voicemail || 0)
  return (
    <>
      <div className="grid grid-4">
        <Stat label="Calls today" value={s.callsToday} />
        <Stat label="Answered" value={Math.max(0, answered)} sub={s.callsToday ? `${Math.round((Math.max(0, answered) / s.callsToday) * 100)}% of calls` : ''} />
        <Stat label="Interested or joined" value={positive} sub="today" />
        <Stat label="Ready to call" value={s.due} sub="in the work queue" />
      </div>
      <div className="dash-cols">
        <section className="card" style={{ padding: 0 }}>
          <div className="card-head" style={{ padding: '14px 16px', margin: 0, borderBottom: '1px solid var(--border)' }}>
            <h2 className="section-title">Recent calls</h2>
            <Link className={`btn sm ${s.due ? 'primary' : ''}`} to="/call"><IconPhone />Start queue</Link>
          </div>
          {!calls ? <p className="small muted" style={{ padding: 16 }}>Loading…</p> : calls.length === 0 ? <p className="small muted" style={{ padding: 16 }}>No calls logged yet.</p> : calls.map((c) => (
            <Link key={c.id} to={`/admin/records/${c.record_id}`} className="queue-row">
              <span className="badge" style={{ minWidth: 96 }}>{OUTCOME_LABEL[c.outcome]}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="small" style={{ fontWeight: 600 }}>{[c.contact_name, c.business_name].filter(Boolean).join(' · ') || 'Deleted record'}</div>
                {c.notes && <div className="caption" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.notes}</div>}
              </div>
              <span className="caption">{fmtDateTime(c.created_at)}</span>
            </Link>
          ))}
        </section>
        <section className="card stack" style={{ gap: 8 }}>
          <h2 className="section-title">Today's outcomes</h2>
          <OutcomeChips s={s} />
        </section>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- pieces
function Stat({ label, value, sub, to }) {
  const body = (<><span className="small muted">{label}</span><span className="stat">{value}</span>{sub && <span className="caption">{sub}</span>}</>)
  return to ? <Link to={to} className="card stat-card stat-link">{body}</Link> : <div className="card stat-card">{body}</div>
}

function NetBar({ n }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row small" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.name}</span><span className="muted">{n.pct === null ? '—' : `${n.pct}%`}</span></div>
      <div className="bar" style={{ height: 6 }}><i style={{ width: `${n.pct || 0}%` }} /></div>
    </div>
  )
}

function RecordRow({ r, right }) {
  return (
    <Link to={`/admin/records/${r.id}`} className="queue-row">
      <span className="badge">Call</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="small" style={{ fontWeight: 600 }}>{[r.contact_name, r.business_name].filter(Boolean).join(' · ')}</div>
        <div className="caption">{[r.district, STATUS_LABEL[r.status]].filter(Boolean).join(' · ')}</div>
      </div>
      <span className="caption">{right}</span>
    </Link>
  )
}

function ListCard({ title, rows, empty, more, right }) {
  return (
    <section className="card" style={{ padding: 0 }}>
      <div className="card-head" style={{ padding: '14px 16px', margin: 0, borderBottom: '1px solid var(--border)' }}>
        <h2 className="section-title">{title}</h2><Link className="small" to={more}>See all</Link>
      </div>
      {!rows ? <p className="small muted" style={{ padding: 16 }}>Loading…</p> : rows.length === 0 ? <p className="small muted" style={{ padding: 16 }}>{empty}</p>
        : rows.map((r) => <RecordRow key={r.id} r={r} right={right(r)} />)}
    </section>
  )
}

function OutcomeChips({ s }) {
  if (s.callsToday === 0) return <p className="small muted">No calls logged yet today.</p>
  return <div className="chips">{Object.entries(s.outcomesToday).map(([k, v]) => <span key={k} className="badge">{OUTCOME_LABEL[k]}: {v}</span>)}</div>
}
