import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { api, DEMO } from './lib/api.js'
import { DEFAULT_SETTINGS } from './lib/constants.js'
import { IconAdmin, IconHome, IconMore } from './components/Icons.jsx'
import OrgSwitcher from './components/OrgSwitcher.jsx'
import Login from './pages/Login.jsx'
import Setup from './pages/Setup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Admin from './pages/Admin.jsx'
import Records from './pages/admin/Records.jsx'
import Networks from './pages/admin/Networks.jsx'
import RecordDetail from './pages/RecordDetail.jsx'
import CallQueue from './pages/CallQueue.jsx'
import More from './pages/More.jsx'
import MoreSection from './pages/more/MoreSection.jsx'
import ComingSoon from './components/ComingSoon.jsx'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
const ORG_KEY = 'dialbase-org'

export default function App() {
  const [session, setSession] = useState(undefined)
  const [orgs, setOrgs] = useState(null)
  const [org, setOrg] = useState(null)
  const [networks, setNetworks] = useState([])
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [due, setDue] = useState(0)
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const path = useLocation().pathname
  const navigate = useNavigate()

  // Clicking a notification while the app is open goes to the page it's about.
  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    const open = (e) => { if (e.data?.type === 'open') navigate(e.data.path) }
    sw.addEventListener('message', open)
    return () => sw.removeEventListener('message', open)
  }, [navigate])

  useEffect(() => {
    api.session().then(setSession)
    return api.onAuth(setSession)
  }, [])

  // After sign-in: load organisations and pick the last one used.
  useEffect(() => {
    if (!session) { setOrgs(null); setOrg(null); return }
    api.listOrgs().then((list) => {
      setOrgs(list)
      let saved = null
      try { saved = localStorage.getItem(ORG_KEY) } catch { /* storage off */ }
      const pick = list.find((o) => o.id === saved) || list[0]
      if (pick) { api.setOrg(pick.id); setOrg(pick.id) }
    }).catch((e) => setError(e.message))
  }, [session])

  const refreshDue = useCallback(() => { api.stats().then((s) => setDue(s.due)).catch(() => {}) }, [])
  const refreshNetworks = useCallback(() => api.listNetworks().then(setNetworks).catch(() => {}), [])

  useEffect(() => {
    if (!org) return
    api.getSettings().then(setSettings).catch(() => {})
    refreshNetworks()
    refreshDue()
  }, [org, refreshDue, refreshNetworks])

  const switchOrg = useCallback((id) => {
    api.setOrg(id); setOrg(id); setNetworks([])
    try { localStorage.setItem(ORG_KEY, id) } catch { /* storage off */ }
  }, [])

  const createOrg = useCallback(async (name) => {
    const o = await api.createOrg(name)
    setOrgs((list) => [...(list || []), { id: o.id, name: o.name }].sort((a, b) => a.name.localeCompare(b.name)))
    switchOrg(o.id)
    return o
  }, [switchOrg])

  const notify = useCallback((msg) => {
    setToast(msg)
    clearTimeout(window.__dbToast)
    window.__dbToast = setTimeout(() => setToast(''), 2600)
  }, [])

  if (session === undefined) return <div className="loading">Loading…</div>
  if (!session) return <Login />
  if (error) return <div className="page"><div className="error">{error}</div></div>
  if (!orgs) return <div className="loading">Loading…</div>

  const ctx = { session, orgs, org, switchOrg, createOrg, networks, refreshNetworks, settings, setSettings, notify, refreshDue }
  if (!orgs.length) return <Ctx.Provider value={ctx}><Setup /></Ctx.Provider>
  if (!org) return <div className="loading">Loading…</div>

  const nav = [
    { to: '/', label: 'Dashboard', icon: <IconHome />, count: due, match: (p) => p === '/' || p.startsWith('/call') },
    { to: '/admin', label: 'Admin', icon: <IconAdmin />, match: (p) => p.startsWith('/admin') },
    { to: '/more', label: 'More', icon: <IconMore />, match: (p) => p.startsWith('/more') },
  ]

  return (
    <Ctx.Provider value={ctx}>
      <div className="shell">
        <aside className="side">
          <div className="logo"><img src="/logo.svg" alt="Dialbase" /></div>
          <OrgSwitcher />
          <nav className="nav">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} className={n.match(path) ? 'active' : ''} aria-current={n.match(path) ? 'page' : undefined}>
                {n.icon}{n.label}{n.count ? <span className="count">{n.count}</span> : null}
              </Link>
            ))}
          </nav>
          <div className="side-foot caption">{session.user?.email}</div>
        </aside>
        <div className="main">
          <header className="topbar"><img src="/logo.svg" alt="Dialbase" /><OrgSwitcher compact /></header>
          {DEMO && <div className="demo-banner">Demo mode: data stays in this browser. Add your Supabase keys to go live.</div>}
          {/* key={org} remounts every page when the organisation changes, so nothing from the last one lingers */}
          <Routes key={org}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/call" element={<CallQueue />} />
            <Route path="/admin" element={<Admin />}>
              <Route index element={<Records />} />
              <Route path="networks" element={<Networks />} />
              <Route path="campaigns" element={<ComingSoon title="Campaigns & sequences" text="Outreach sequences across calls, SMS and email, and the rules that space them out." />} />
              <Route path="handoff" element={<ComingSoon title="Handoff" text="Records sent to your admin panel, waiting or failed, and the outcomes reported back." />} />
            </Route>
            <Route path="/admin/coverage" element={<Navigate to="/admin/networks" replace />} />
            <Route path="/admin/records/:id" element={<RecordDetail />} />
            <Route path="/more" element={<More />} />
            <Route path="/more/:section" element={<MoreSection />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <nav className="tabbar">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className={n.match(path) ? 'active' : ''} aria-current={n.match(path) ? 'page' : undefined}>{n.icon}{n.label}</Link>
          ))}
        </nav>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </Ctx.Provider>
  )
}
