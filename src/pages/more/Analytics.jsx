import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { OUTCOME_LABEL, STATUSES } from '../../lib/constants.js'
import Areas from './Areas.jsx'

export default function Analytics() {
  const [params] = useSearchParams()
  const overview = params.get('view') === 'overview'
  return (
    <>
      <nav className="tabs-line" aria-label="Analytics views">
        <Link to="/more/analytics" replace className={overview ? '' : 'active'} aria-current={overview ? undefined : 'page'}>Areas</Link>
        <Link to="/more/analytics?view=overview" replace className={overview ? 'active' : ''} aria-current={overview ? 'page' : undefined}>Overview</Link>
      </nav>
      {overview ? <Overview /> : <Areas />}
    </>
  )
}

function Overview() {
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api.stats().then(setS).catch((e) => setError(e.message)) }, [])
  if (error) return <div className="error">{error}</div>
  if (!s) return <div className="loading">Loading…</div>
  const max = Math.max(1, ...STATUSES.map((st) => s.byStatus[st.id] || 0))
  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="card-head"><h2 className="section-title">Pipeline</h2><span className="caption">{s.total} records</span></div>
        <div className="stack" style={{ gap: 10 }}>
          {STATUSES.map((st) => {
            const n = s.byStatus[st.id] || 0
            return (
              <Link key={st.id} to={`/admin?status=${st.id}`} className="district-row" style={{ gridTemplateColumns: '112px 1fr 40px', color: 'inherit', textDecoration: 'none' }}>
                <span className={`badge ${st.id}`} style={{ justifySelf: 'start' }}>{st.label}</span>
                <div className="bar"><i style={{ width: `${(n / max) * 100}%` }} /></div>
                <b style={{ textAlign: 'right' }}>{n}</b>
              </Link>
            )
          })}
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h2 className="section-title">Today's calls</h2><span className="caption">{s.callsToday} logged</span></div>
        {s.callsToday === 0 ? <p className="small muted">No calls logged yet today.</p> : (
          <div className="stack" style={{ gap: 8 }}>
            {Object.entries(s.outcomesToday).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="row" style={{ justifyContent: 'space-between' }}><span className="small">{OUTCOME_LABEL[k]}</span><b>{v}</b></div>
            ))}
          </div>
        )}
        <p className="caption" style={{ marginTop: 16 }}>Trends over time and forecasts come in a later version.</p>
      </div>
    </div>
  )
}
