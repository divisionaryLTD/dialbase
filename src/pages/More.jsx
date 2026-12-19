import { Link } from 'react-router-dom'
import { SECTIONS } from './more/sections.jsx'

export default function More() {
  return (
    <div className="page">
      <h1 className="page-title">More</h1>
      <div className="more-grid">
        {SECTIONS.map((s) => (
          <Link key={s.id} to={`/more/${s.id}`} className="more-card">
            <span className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
              <span className="more-icon">{s.icon}</span>
              <span className="section-title" style={{ fontSize: 15 }}>{s.name}</span>
              {!s.Page && <span className="badge" style={{ marginLeft: 'auto' }}>Soon</span>}
            </span>
            <span className="small muted">{s.desc}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
