import { STATUS_LABEL, OUTCOME_LABEL, SOURCE_LABEL, missingCore } from '../lib/constants.js'
import { useApp } from '../App.jsx'
import { fmtDateTime } from '../lib/util.js'

export function RecordHeader({ record }) {
  return (
    <div className="who">
      <div className="row"><span className={`badge ${record.status}`}>{STATUS_LABEL[record.status]}</span>
        {missingCore(record).length > 0 && <span className="badge draft" title={`Missing ${missingCore(record).join(', ').toLowerCase()}`}>Draft · missing {missingCore(record).join(', ').toLowerCase()}</span>}
        {record.source === 'ai_add' && <span className="badge interested">Added by AI</span>}
        {record.consent && <span className="badge joined">Consented</span>}
        {record.on_tps && <span className="badge do_not_call">On TPS/CTPS</span>}
      </div>
      <h1 className="biz">{record.business_name}</h1>
      <p className="muted">{[record.contact_name, record.postcode].filter(Boolean).join(' · ')}</p>
    </div>
  )
}

export function RecordFacts({ record }) {
  const { networks } = useApp()
  const netName = Object.fromEntries(networks.map((n) => [n.id, n.name]))
  const facts = [
    ['Phone', record.phone], ['Email', record.email || null], ['Postcode', record.postcode],
    ['Areas covered', (record.areas || []).join(', ')],
    ['Calls made', record.call_count], ['Last called', record.last_called_at && fmtDateTime(record.last_called_at)],
    ['Next call', record.next_call_at && fmtDateTime(record.next_call_at)],
    ['Added', [SOURCE_LABEL[record.source] || 'Not recorded', record.created_at && fmtDateTime(record.created_at)].filter(Boolean).join(' · ')],
  ]
  return (
    <div className="stack" style={{ gap: 10 }}>
      {facts.map(([k, v]) => (
        <div key={k} className="row" style={{ justifyContent: 'space-between' }}><span className="small muted">{k}</span><span className="small" style={{ fontWeight: 500 }}>{v === null || v === undefined || v === '' ? '—' : v}</span></div>
      ))}
      {(record.networks || []).length > 0 && (
        <div className="stack" style={{ gap: 6, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
          {record.networks.map((l) => (
            <div key={l.network_id}><div className="small" style={{ fontWeight: 600 }}>{netName[l.network_id] || 'Network'}</div><div className="caption">{l.services.join(', ') || 'No services picked'}</div></div>
          ))}
        </div>
      )}
      {record.notes && <div className="small" style={{ whiteSpace: 'pre-wrap', paddingTop: 6, borderTop: '1px solid var(--border)' }}>{record.notes}</div>}
    </div>
  )
}

export function CallHistory({ calls }) {
  if (!calls) return <p className="small muted">Loading…</p>
  if (!calls.length) return <p className="small muted">No calls yet.</p>
  return (
    <div className="history">
      {calls.map((c) => (
        <div key={c.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b className="small">{OUTCOME_LABEL[c.outcome]}</b><span className="caption">{fmtDateTime(c.created_at)}</span></div>
          {c.callback_at && <div className="caption">Call back {fmtDateTime(c.callback_at)}</div>}
          {c.notes && <div className="small" style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{c.notes}</div>}
        </div>
      ))}
    </div>
  )
}
