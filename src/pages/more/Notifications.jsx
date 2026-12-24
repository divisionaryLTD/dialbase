import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import { DEMO } from '../../lib/api.js'
import { isInstalled, isPhone, isSafari, pushSupported } from '../../lib/push.js'
import { useNotifications } from '../../lib/useNotifications.js'

const when = (iso) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// One thing you can be told about: a tick box, and its options once it's on.
function Choice({ label, hint, on, onChange, children }) {
  return (
    <div className="n-choice">
      <label className="n-tick"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><span><b>{label}</b><small>{hint}</small></span></label>
      {on && children && <div className="n-opts">{children}</div>}
    </div>
  )
}

export default function Notifications() {
  const { notify } = useApp()
  const { data, mine, ready, busy, error, turnOn, remove, test, setPref } = useNotifications(notify)
  const p = data?.prefs
  const can = pushSupported()
  const inBrowser = can && !isInstalled()

  return (
    <div className="stack">
      {error && <div className="error" role="alert">{error}</div>}
      <div className="n-cols">
        <div className="n-col">
          <section className="card">
            <h2 className="section-title">This device</h2>
            {DEMO ? <p className="small muted">Notifications work on the live site once you're signed in. Demo mode only remembers your choices.</p>
              : !can ? <p className="small muted">{isPhone() ? 'On a phone, add Dialbase to your home screen first (Share → Add to Home Screen), open it from there, then come back to this page.' : 'This browser can\'t show notifications. Use Safari on macOS Ventura or later, or Chrome.'}</p>
                : (
                  <>
                    <p className="n-state"><i className={mine ? 'on' : ''} />{mine ? `On: ${mine.label}` : 'Off'}</p>
                    {mine ? (
                      <div className="row">
                        <button type="button" className="btn primary" disabled={!!busy} onClick={test}>{busy === 'test' ? 'Sending…' : 'Send a test'}</button>
                        <button type="button" className="btn ghost" disabled={!!busy} onClick={() => remove(mine)}>Turn off</button>
                      </div>
                    ) : <button type="button" className="btn primary" disabled={!ready || !!busy} onClick={turnOn}>{busy === 'on' ? 'Turning on…' : 'Turn on notifications'}</button>}
                    {inBrowser && !mine && (
                      <p className="caption">{isSafari() && !isPhone()
                        ? 'You\'re in a Safari tab. For the Dock app, choose File → Add to Dock, open Dialbase from the Dock, sign in, and turn them on there. Use one or the other, or you\'ll get everything twice.'
                        : 'You\'re in a browser tab. If you also use Dialbase as an app on this device, turn them on there instead, or you\'ll get everything twice.'}</p>
                    )}
                    {mine && <p className="caption">They arrive even when Dialbase is closed. If your computer is asleep, they arrive when it wakes.</p>}
                  </>
                )}
          </section>
          {data?.devices.length > 0 && (
            <section className="card">
              <h2 className="section-title">Your devices</h2>
              <ul className="n-list">
                {data.devices.map((d) => (
                  <li key={d.id}>
                    <span><b>{d.label}{d.id === mine?.id ? ' (this one)' : ''}</b><small>{d.last_at ? `Last sent ${when(d.last_at)}` : `Added ${when(d.created_at)}`}</small></span>
                    <button type="button" className="btn ghost sm" disabled={!!busy} aria-label={`Turn off ${d.label}`} onClick={() => remove(d)}>Turn off</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="card">
          <h2 className="section-title">What to tell you about</h2>
          {p ? (
            <>
              <Choice label="Callbacks" hint="When a callback you booked is due. Automatic retries after no answer or voicemail don't notify you." on={p.callbacks} onChange={(callbacks) => setPref({ callbacks })}>
                <label className="field"><span>Tell me</span>
                  <select className="input" value={p.callback_lead} onChange={(e) => setPref({ callback_lead: Number(e.target.value) })}>
                    <option value={0}>At the time</option>
                    {[5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} minutes before</option>)}
                  </select>
                </label>
              </Choice>
              <Choice label="Morning summary" hint="How many are ready to call and which callbacks are booked, on your calling days." on={p.summary} onChange={(summary) => setPref({ summary })}>
                <label className="field"><span>Send at</span><input className="input" type="time" required value={p.summary_time} onChange={(e) => e.target.value && setPref({ summary_time: e.target.value })} /></label>
              </Choice>
            </>
          ) : !error && <p className="small muted">Loading…</p>}
        </section>

        <section className="card">
          <h2 className="section-title">Recent</h2>
          {data?.recent.length ? (
            <ul className="n-list">
              {data.recent.map((n) => (
                <li key={n.id}><Link to={n.url}><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small>{when(n.created_at)}</small></Link></li>
              ))}
            </ul>
          ) : <p className="small muted">Nothing sent yet. The last 30 days show here.</p>}
        </section>
      </div>
    </div>
  )
}
