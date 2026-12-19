import { CHANGELOG } from '../../lib/changelog.js'

const fmt = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export default function Changelog() {
  return (
    <div className="stack">
      {CHANGELOG.map((e) => (
        <div key={`${e.date}-${e.title}`} className="card stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 className="section-title">{e.title}</h2>
            <span className="caption">{fmt(e.date)}</span>
          </div>
          <ul className="small" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {e.changes.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </div>
      ))}
    </div>
  )
}
