import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { SOURCES, STATUSES, STATUS_LABEL, isDraft } from '../../lib/constants.js'
import { fmtDateTime } from '../../lib/util.js'
import RecordForm from '../../components/RecordForm.jsx'
import ImportCsv from '../../components/ImportCsv.jsx'
import AiAddRecords from '../../components/AiAddRecords.jsx'
import { useApp } from '../../App.jsx'

export default function Records() {
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const { notify, refreshDue, networks } = useApp()
  const status = params.get('status') || ''
  const district = params.get('district') || ''
  const networkId = params.get('network') || ''
  const draft = params.get('draft') === '1'
  const source = params.get('source') || ''
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  const netName = Object.fromEntries(networks.map((n) => [n.id, n.name]))

  const setParam = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }) }

  const closeAi = () => { const p = new URLSearchParams(params); p.delete('ai'); p.delete('near'); p.delete('areas'); setParams(p, { replace: true }) }

  useEffect(() => {
    const t = setTimeout(() => {
      api.listRecords({ search, status, district, networkId, draft, source }).then(setRows).catch((e) => setError(e.message))
    }, search ? 200 : 0)
    return () => clearTimeout(t)
  }, [search, status, district, networkId, draft, source, tick])

  const reload = () => { setTick((t) => t + 1); refreshDue() }
  const filtered = search || status || district || networkId || draft || source

  return (
    <>
      <div className="stack" style={{ gap: 12 }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: '1 1 280px', width: 'auto' }} type="search" placeholder="Search contact, business, phone, email or postcode" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input" style={{ width: 'auto', flex: '0 0 auto' }} aria-label="Network" value={networkId} onChange={(e) => setParam('network', e.target.value)}>
            <option value="">Network: All</option>
            {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
          <select className="input" style={{ width: 'auto', flex: '0 0 auto' }} aria-label="Added by" value={source} onChange={(e) => setParam('source', e.target.value)}>
            <option value="">Added by: All</option>
            {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div className="chips">
          <button className={`chip ${!status ? 'on' : ''}`} onClick={() => setParam('status', '')}>All</button>
          {STATUSES.map((s) => <button key={s.id} className={`chip ${status === s.id ? 'on' : ''}`} onClick={() => setParam('status', s.id)}>{s.label}</button>)}
          <button className={`chip ${draft ? 'on' : ''}`} onClick={() => setParam('draft', draft ? '' : '1')} aria-pressed={draft}>Drafts</button>
          {district && <button className="chip on" onClick={() => setParam('district', '')}>Area: {district} ✕</button>}
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {!rows ? <div className="loading">Loading…</div> : rows.length === 0 ? (
        <div className="card empty">
          <h2 className="section-title">{filtered ? 'No records match' : 'No records yet'}</h2>
          <p className="small muted">{filtered ? 'Try another search or filter.' : 'Import a CSV, add a record, or use AI Add record to find businesses on Google.'}</p>
        </div>
      ) : (
        <>
          <div className="table-wrap records">
            <table>
              <thead><tr><th>Contact / business</th><th>Phone number</th><th>Networks</th><th>Services</th><th>Areas</th><th>Status</th><th>Next call</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const services = [...new Set((r.networks || []).flatMap((l) => l.services))]
                  return (
                    <tr key={r.id} onClick={() => nav(`/admin/records/${r.id}`)}>
                      <td><div className="cell-main">{r.business_name}</div><div className="caption">{r.contact_name}</div></td>
                      <td className="small" style={{ whiteSpace: 'nowrap' }}>{r.phone}</td>
                      <td className="small">{(r.networks || []).map((l) => netName[l.network_id]).filter(Boolean).join(', ') || <span className="muted">—</span>}</td>
                      <td className="small">{services.length > 2 ? `${services.slice(0, 2).join(', ')} +${services.length - 2}` : services.join(', ') || <span className="muted">—</span>}</td>
                      <td className="small">{(r.areas || []).length ? (r.areas.length > 3 ? `${r.areas.slice(0, 3).join(', ')} +${r.areas.length - 3}` : r.areas.join(', ')) : r.district || '—'}</td>
                      <td><span className={`badge ${r.status}`}>{STATUS_LABEL[r.status]}</span>{isDraft(r) && <span className="badge draft" style={{ marginLeft: 4 }}>Draft</span>}{r.on_tps && <span className="badge do_not_call" style={{ marginLeft: 4 }}>TPS</span>}{r.source === 'ai_add' && <span className="badge interested" style={{ marginLeft: 4 }}>AI</span>}</td>
                      <td className="small" style={{ whiteSpace: 'nowrap' }}>{r.next_call_at ? fmtDateTime(r.next_call_at) : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="list-mobile">
            {rows.map((r) => (
              <Link key={r.id} to={`/admin/records/${r.id}`}>
                <div><div className="cell-main">{r.business_name}</div><div className="caption">{[(r.networks || []).map((l) => netName[l.network_id]).filter(Boolean).join(', '), r.district].filter(Boolean).join(' · ')}</div></div>
                <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>{isDraft(r) && <span className="badge draft">Draft</span>}<span className={`badge ${r.status}`}>{STATUS_LABEL[r.status]}</span></span>
              </Link>
            ))}
          </div>
          <p className="caption">{rows.length} {rows.length === 1 ? 'record' : 'records'}{rows.length >= 500 ? ' (showing the 500 most recently updated; search to narrow down)' : ''}</p>
        </>
      )}

      {params.get('add') && (
        <RecordForm
          initial={networkId ? { networks: [{ network_id: networkId, services: [] }] } : undefined}
          onCancel={() => setParam('add', '')}
          onSave={async (r) => { await api.createRecord(r); setParam('add', ''); notify('Record added'); reload() }}
        />
      )}
      {params.get('ai') && (
        <AiAddRecords
          defaultNetwork={networkId}
          defaultLocation={params.get('near') || ''}
          defaultAreas={params.get('areas') || ''}
          onCancel={closeAi}
          onDone={(n) => { closeAi(); notify(`${n} ${n === 1 ? 'record' : 'records'} added`); reload() }}
        />
      )}
      {params.get('import') && (
        <ImportCsv
          defaultNetwork={networkId}
          onCancel={() => setParam('import', '')}
          onDone={(n) => { setParam('import', ''); notify(`${n} records imported`); reload() }}
        />
      )}
    </>
  )
}
