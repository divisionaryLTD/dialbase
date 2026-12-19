import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import { DAYS } from '../../lib/constants.js'
import { useApp } from '../../App.jsx'

export default function Compliance() {
  const { settings, setSettings, notify } = useApp()
  const [s, setS] = useState(settings)
  useEffect(() => setS(settings), [settings])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const toggleDay = (d) => setS({ ...s, call_days: s.call_days.includes(d) ? s.call_days.filter((x) => x !== d) : [...s.call_days, d].sort() })

  async function save(e) {
    e.preventDefault()
    if (s.call_window_end <= s.call_window_start) { setError('The window must end after it starts.'); return }
    setBusy(true); setError('')
    try { await api.saveSettings(s); setSettings(s); notify('Compliance rules saved') } catch (err) { setError(err.message) }
    setBusy(false)
  }

  return (
    <form className="card stack" onSubmit={save}>
      <div>
        <h2 className="section-title">Calling rules</h2>
        <p className="small muted">The call screen won't let you dial outside these hours, or before a number has been checked against TPS/CTPS.</p>
      </div>
      <div className="form-grid">
        <label className="field"><span>Earliest call</span><input className="input" type="time" value={s.call_window_start} onChange={(e) => setS({ ...s, call_window_start: e.target.value })} /></label>
        <label className="field"><span>Latest call</span><input className="input" type="time" value={s.call_window_end} onChange={(e) => setS({ ...s, call_window_end: e.target.value })} /></label>
      </div>
      <div className="field"><span>Calling days</span>
        <div className="chips">{DAYS.map((d, i) => <button type="button" key={d} className={`chip ${s.call_days.includes(i) ? 'on' : ''}`} onClick={() => toggleDay(i)} aria-pressed={s.call_days.includes(i)}>{d}</button>)}</div>
      </div>
      <label className="check"><input type="checkbox" checked={s.require_tps_check} onChange={(e) => setS({ ...s, require_tps_check: e.target.checked })} />Require a TPS/CTPS check before calling a number</label>
      {error && <div className="error">{error}</div>}
      <div><button className="btn primary" disabled={busy}>Save rules</button></div>
      <p className="caption">Consent records, suppression lists and an audit log come in a later version. These checks help; they aren't legal advice.</p>
    </form>
  )
}
