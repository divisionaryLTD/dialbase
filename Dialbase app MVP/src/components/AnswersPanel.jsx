import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { isAnswered, missingCore, verification } from '../lib/constants.js'
import { syncVerified } from '../lib/verify.js'
import FieldInput from './FieldInput.jsx'
import { useApp } from '../App.jsx'

// The network fields for a record. On the call screen (askOnly) it shows the Ask on call
// questions; on the record page it shows every field. Answers save as you go.
export default function AnswersPanel({ record, onRecordChange, askOnly = false, flushRef }) {
  const { networks } = useApp()
  const [answers, setAnswers] = useState(null)
  const [state, setState] = useState('')
  const pending = useRef({})
  const timer = useRef(null)
  const latest = useRef(record)
  latest.current = record

  useEffect(() => {
    setAnswers(null); pending.current = {}
    api.getAnswers(record.id).then(setAnswers).catch(() => setAnswers({}))
  }, [record.id])

  // Save on the way out too, so nothing typed is lost when moving to the next call.
  useEffect(() => () => { if (Object.keys(pending.current).length) flush(record.id) }, [record.id])

  if (flushRef) flushRef.current = () => { clearTimeout(timer.current); return flush(record.id) }

  async function flush(recordId) {
    const batch = pending.current; pending.current = {}
    if (!Object.keys(batch).length) return
    setState('Saving…')
    try {
      await api.saveAnswers(recordId, batch)
      const all = await api.getAnswers(recordId)
      if (recordId === latest.current.id) {
        const r = await syncVerified(latest.current, networks, all)
        if (r !== latest.current) onRecordChange?.(r)
        setState('Saved')
      }
    } catch (e) { setState(`Couldn't save: ${e.message}`) }
  }

  function change(fieldId, value) {
    setAnswers((a) => ({ ...a, [fieldId]: value }))
    pending.current[fieldId] = value
    setState('')
    clearTimeout(timer.current)
    const id = record.id
    timer.current = setTimeout(() => flush(id), 700)
  }

  if (!answers) return <p className="small muted">Loading questions…</p>

  const v = verification(record, networks, answers)
  const shown = askOnly ? v.fields.filter((f) => f.ask_on_call) : v.fields
  const answered = shown.filter((f) => isAnswered(answers[f.id])).length
  const missing = missingCore(record)

  if (!(record.networks || []).length) {
    return <p className="small muted">This record isn't in a network yet, so there are no questions to ask. Add it to a network from the record page.</p>
  }
  if (!shown.length) {
    return <p className="small muted">No {askOnly ? 'Ask on call ' : ''}questions set up for {(record.networks || []).length > 1 ? 'these networks' : 'this network'} yet. <Link to="/admin/networks">Add some</Link> in Networks &amp; coverage.</p>
  }

  const groups = shown.reduce((g, f) => ((g[f.network] ||= []).push(f), g), {})

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="stack" style={{ gap: 6 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small">{answered} of {shown.length} answered · {v.openRequired.length} required still open</span>
          <span className="caption" role="status">{state}</span>
        </div>
        <div className="bar" style={{ height: 6 }}><i style={{ width: `${(answered / shown.length) * 100}%` }} /></div>
      </div>
      {Object.entries(groups).map(([net, fields]) => (
        <div key={net} className="stack" style={{ gap: 12 }}>
          {Object.keys(groups).length > 1 && <span className="caption" style={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em' }}>{net}</span>}
          {fields.map((f) => (
            <div key={f.id} className={`question ${isAnswered(answers[f.id]) ? 'done' : ''}`}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                <label className="small" htmlFor={`f-${f.id}`} style={{ fontWeight: 600, flex: '1 1 180px' }}>{f.label}</label>
                <span className="row" style={{ gap: 4 }}>
                  {f.required_to_verify && <span className="badge callback">Required to verify</span>}
                  {!askOnly && f.ask_on_call && <span className="badge interested">Ask on call</span>}
                </span>
              </div>
              <FieldInput field={f} value={answers[f.id]} onChange={(val) => change(f.id, val)} />
            </div>
          ))}
        </div>
      ))}
      <div className={`next-step ${v.ready ? 'ok' : ''}`}>
        {v.ready
          ? (record.status === 'verified' ? 'Verified · ready to hand off' : record.status === 'joined' ? 'All required answered · verifying…' : 'All required answered · verifies once they join')
          : [v.openRequired.length && `${v.openRequired.length} required ${v.openRequired.length === 1 ? 'question' : 'questions'} to answer`,
             missing.length && `missing ${missing.join(', ').toLowerCase()}`].filter(Boolean).join(' · ').replace(/^./, (c) => c.toUpperCase()) + ' before this record can be verified'}
      </div>
    </div>
  )
}
