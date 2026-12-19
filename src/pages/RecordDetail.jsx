import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { IconBack } from '../components/Icons.jsx'
import CallPanel from '../components/CallPanel.jsx'
import AnswersPanel from '../components/AnswersPanel.jsx'
import { syncVerified } from '../lib/verify.js'
import RecordForm from '../components/RecordForm.jsx'
import { CallHistory, RecordFacts, RecordHeader } from '../components/RecordSummary.jsx'
import { useApp } from '../App.jsx'

export default function RecordDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { notify, refreshDue, networks } = useApp()
  const [record, setRecord] = useState(null)
  const [calls, setCalls] = useState(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const flushAnswers = useRef(null)

  useEffect(() => {
    api.getRecord(id).then(setRecord).catch((e) => setError(e.message))
    api.listCalls(id).then(setCalls).catch(() => setCalls([]))
  }, [id])

  async function remove() {
    if (!window.confirm(`Delete ${record.business_name} and its call history? This can't be undone.`)) return
    await api.deleteRecord(id); notify('Record deleted'); refreshDue(); nav('/admin')
  }

  if (error) return <div className="page"><div className="error">{error}</div></div>
  if (!record) return <div className="loading">Loading…</div>

  return (
    <div className="page">
      <div className="page-head">
        <Link className="btn ghost sm" to="/admin"><IconBack />Admin</Link>
        <div className="row">
          <button className="btn ghost" onClick={remove}>Delete</button>
          <button className="btn" onClick={() => setEditing(true)}>Edit</button>
        </div>
      </div>
      <div className="call-layout">
        <div className="stack">
          <div className="card stack" style={{ padding: 24, gap: 20 }}>
          <RecordHeader record={record} />
          <CallPanel record={record} onRecordChange={setRecord} beforeSave={() => flushAnswers.current?.()}
            onLogged={async (r) => { setRecord(r); setCalls(await api.listCalls(id)); notify('Call saved'); refreshDue() }} />
        </div>
          <div className="card"><div className="card-head"><h2 className="section-title">Network fields</h2></div><AnswersPanel record={record} onRecordChange={setRecord} flushRef={flushAnswers} /></div>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><h2 className="section-title">Details</h2></div><RecordFacts record={record} /></div>
          <div className="card"><div className="card-head"><h2 className="section-title">Call history</h2></div><CallHistory calls={calls} /></div>
        </div>
      </div>
      {editing && (
        <RecordForm title="Edit record" initial={record} onCancel={() => setEditing(false)}
          onSave={async (r) => {
            const saved = await api.updateRecord(id, r)
            setRecord(await syncVerified(saved, networks, await api.getAnswers(id)))
            setEditing(false); notify('Saved'); refreshDue()
          }} />
      )}
    </div>
  )
}
