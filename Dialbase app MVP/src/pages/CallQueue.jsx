import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { IconBack, IconSkip } from '../components/Icons.jsx'
import CallPanel from '../components/CallPanel.jsx'
import AnswersPanel from '../components/AnswersPanel.jsx'
import { CallHistory, RecordFacts, RecordHeader } from '../components/RecordSummary.jsx'
import { useApp } from '../App.jsx'

export default function CallQueue() {
  const { notify, refreshDue } = useApp()
  const [queue, setQueue] = useState(null)
  const [skipped, setSkipped] = useState([])
  const [calls, setCalls] = useState(null)
  const [done, setDone] = useState(0)
  const [error, setError] = useState('')
  const flushAnswers = useRef(null)

  const load = useCallback(async (skip) => {
    try { setQueue(await api.queue(skip)) } catch (e) { setError(e.message) }
  }, [])

  useEffect(() => { load(skipped) }, [load, skipped])

  const current = queue?.[0]
  useEffect(() => {
    setCalls(null)
    if (current) api.listCalls(current.id).then(setCalls).catch(() => setCalls([]))
  }, [current?.id])

  const replaceCurrent = (r) => setQueue((q) => [r, ...q.slice(1)])

  async function onLogged() {
    setDone((d) => d + 1)
    notify('Saved. Next call ready.')
    refreshDue()
    await load(skipped)
  }

  if (error) return <div className="page"><div className="error">{error}</div></div>
  if (!queue) return <div className="loading">Loading…</div>

  if (!current) {
    return (
      <div className="page">
        <Link className="btn ghost sm" to="/" style={{ alignSelf: 'flex-start', marginLeft: -12 }}><IconBack />Dashboard</Link>
        <h1 className="page-title">Work queue</h1>
        <div className="card empty">
          <h2 className="section-title">{done ? `Queue clear: ${done} ${done === 1 ? 'call' : 'calls'} logged` : 'Nothing to call right now'}</h2>
          <p className="small muted">New records and due callbacks appear here. {skipped.length ? `${skipped.length} skipped this session.` : ''}</p>
          <div className="row">
            {skipped.length > 0 && <button className="btn" onClick={() => setSkipped([])}>Bring back skipped</button>}
            <Link className="btn primary" to="/admin?add=1">Add records</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link className="btn ghost sm" to="/" style={{ marginLeft: -12 }}><IconBack />Dashboard</Link>
          <h1 className="page-title">Work queue</h1>
          <p className="small muted">{queue.length} to call{done ? ` · ${done} done this session` : ''}</p>
        </div>
        <button className="btn" onClick={() => setSkipped((s) => [...s, current.id])}><IconSkip />Skip</button>
      </div>
      <div className="call-layout">
        <div className="card stack" style={{ padding: 24, gap: 20 }}>
          <RecordHeader record={current} />
          <CallPanel record={current} onRecordChange={replaceCurrent} onLogged={onLogged} saveLabel="Save & next call" beforeSave={() => flushAnswers.current?.()} />
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><h2 className="section-title">Ask on call</h2></div><AnswersPanel key={current.id} record={current} onRecordChange={replaceCurrent} askOnly flushRef={flushAnswers} /></div>
          <div className="card"><div className="card-head"><h2 className="section-title">Details</h2><Link className="small" to={`/admin/records/${current.id}`}>Open record</Link></div><RecordFacts record={current} /></div>
          <div className="card"><div className="card-head"><h2 className="section-title">Call history</h2></div><CallHistory calls={calls} /></div>
        </div>
      </div>
    </div>
  )
}
