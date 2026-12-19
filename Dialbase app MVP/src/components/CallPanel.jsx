import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { OUTCOMES } from '../lib/constants.js'
import { complianceChecks, fromLocalInput, telHref, toLocalInput, tomorrowAt } from '../lib/util.js'
import { IconAlert, IconCheck, IconPhone } from './Icons.jsx'
import { syncVerified } from '../lib/verify.js'
import { useApp } from '../App.jsx'

// The compliance checks, Call button and outcome logger for one record.
// onLogged(updatedRecord) runs after a call is saved.
export default function CallPanel({ record, onRecordChange, onLogged, saveLabel = 'Save call', beforeSave }) {
  const { settings, networks } = useApp()
  const [outcome, setOutcome] = useState('')
  const [notes, setNotes] = useState('')
  const [callbackAt, setCallbackAt] = useState(toLocalInput(tomorrowAt()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(new Date())

  useEffect(() => { setOutcome(''); setNotes(''); setError(''); setCallbackAt(toLocalInput(tomorrowAt())) }, [record.id])
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t) }, [])

  // Number keys pick an outcome, when not typing.
  useEffect(() => {
    function onKey(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return
      const o = OUTCOMES.find((x) => x.key === e.key)
      if (o) setOutcome(o.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const checks = complianceChecks(record, settings, now)
  const canCall = checks.every((c) => c.ok)
  const needsTime = OUTCOMES.find((o) => o.id === outcome)?.needsTime

  async function setTps(patch) {
    setError('')
    try { onRecordChange(await api.updateRecord(record.id, patch)) } catch (e) { setError(e.message) }
  }

  async function save() {
    if (!outcome) return
    setBusy(true); setError('')
    try {
      await beforeSave?.()
      let updated = await api.logCall({
        record_id: record.id, outcome, notes: notes.trim(),
        callback_at: needsTime ? fromLocalInput(callbackAt) : null,
      })
      if (updated.status === 'joined') updated = await syncVerified(updated, networks, await api.getAnswers(record.id))
      setOutcome(''); setNotes('')
      await onLogged(updated)
    } catch (e) { setError(e.message) }
    setBusy(false)
  }

  return (
    <div className="stack">
      <div className="checks">
        {canCall ? (
          <div className="checkline">
            <IconCheck />
            <div className="small"><b>Clear to call</b>In your call window · TPS/CTPS checked · not do-not-call</div>
          </div>
        ) : checks.filter((c) => !c.ok).map((c) => (
          <div key={c.id} className={`checkline ${c.ok ? '' : 'bad'}`}>
            {c.ok ? <IconCheck /> : <IconAlert />}
            <div className="small"><b>{c.label}</b>{c.detail}
              {c.id === 'tps' && !c.ok && !record.on_tps && (
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn sm" onClick={() => setTps({ tps_checked: true, on_tps: false })}>Checked, not listed</button>
                  <button className="btn sm" onClick={() => setTps({ tps_checked: true, on_tps: true, status: 'do_not_call' })}>It's listed</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <a className={`btn primary call ${canCall ? '' : 'disabled'}`} href={canCall ? telHref(record.phone) : undefined}
        aria-disabled={!canCall} style={canCall ? null : { opacity: 0.45, pointerEvents: 'none' }}>
        <IconPhone />Call {record.phone || ''}
      </a>

      <div className="stack" style={{ gap: 8 }}>
        <span className="small" style={{ fontWeight: 600 }}>Outcome</span>
        <div className="outcomes">
          {OUTCOMES.map((o) => (
            <button key={o.id} type="button" className={`outcome ${o.danger ? 'danger' : ''} ${outcome === o.id ? 'on' : ''}`} onClick={() => setOutcome(o.id)} aria-pressed={outcome === o.id}>
              {o.label}<kbd className="hide-mobile">{o.key}</kbd>
            </button>
          ))}
        </div>
      </div>
      {needsTime && (
        <label className="field"><span>Call back at</span>
          <input className="input" type="datetime-local" value={callbackAt} onChange={(e) => setCallbackAt(e.target.value)} />
        </label>
      )}
      <label className="field"><span>Notes</span>
        <textarea className="input" placeholder="What was said, who to ask for, best time to call…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {error && <div className="error">{error}</div>}
      <button className="btn primary block" disabled={!outcome || busy} onClick={save}>{busy ? 'Saving…' : saveLabel}</button>
    </div>
  )
}
