import { CHANGELOG, TYPE_LABEL } from '../../lib/changelog.js'

const fmt = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export default function Changelog() {
  return (
    <div className="stack">
      {CHANGELOG.map((e, i) => (
        <div key={`${e.date}-${e.title}`} className="card stack" style={{ gap: 10 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 className="section-title">{e.title}</h2>
            <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              {i === 0 && <span className="badge cl-latest">Latest</span>}
              <span className="caption">{fmt(e.date)}</span>
            </span>
          </div>
          <ul className="changelog-list">
            {e.changes.map((c, j) => {
              // An entry written as plain text still shows, just without a label.
              const { type, text } = typeof c === 'string' ? { type: null, text: c } : c
              return (
                <li key={j}>
                  {type ? <span className={`badge cl-${type}`}>{TYPE_LABEL[type] || type}</span> : <span className="cl-spacer" />}
                  <span className="small">{text}</span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
