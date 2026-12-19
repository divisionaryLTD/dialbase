import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { IconPlus, IconSparkle, IconUpload } from '../components/Icons.jsx'

const TABS = [
  { to: '/admin', label: 'Records', end: true },
  { to: '/admin/networks', label: 'Networks & coverage' },
  { to: '/admin/campaigns', label: 'Campaigns & sequences' },
  { to: '/admin/handoff', label: 'Handoff' },
]

// Admin: where the network is built and managed.
export default function Admin() {
  const nav = useNavigate()
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Admin</h1>
        <div className="row">
          <button className="btn" onClick={() => nav('/admin?import=1')}><IconUpload />Import</button>
          <button className="btn" onClick={() => nav('/admin?ai=1')}><IconSparkle />AI Add record</button>
          <button className="btn primary" onClick={() => nav('/admin?add=1')}><IconPlus />Add record</button>
        </div>
      </div>
      <nav className="tabs-line" aria-label="Admin sections">
        {TABS.map((t) => <NavLink key={t.to} to={t.to} end={t.end}>{t.label}</NavLink>)}
      </nav>
      <Outlet />
    </div>
  )
}
