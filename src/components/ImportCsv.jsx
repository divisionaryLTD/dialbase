import { useState } from 'react'
import { api } from '../lib/api.js'
import { IMPORT_FIELDS, guessMapping, parseCsv } from '../lib/util.js'
import { useApp } from '../App.jsx'

export default function ImportCsv({ onDone, onCancel, defaultNetwork = '' }) {
  const { networks } = useApp()
  const [networkId, setNetworkId] = useState(defaultNetwork)
  const [rows, setRows] = useState(null)
  const [map, setMap] = useState({})
  const [tps, setTps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pickFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setError('')
    const parsed = parseCsv(await f.text())
    if (parsed.length < 2) { setError('That file has no rows under the header.'); return }
    setRows(parsed); setMap(guessMapping(parsed[0]))
  }

  const headers = rows?.[0] || []
  const body = rows?.slice(1) || []
  const records = body.map((cells) => {
    const r = { tps_checked: tps }
    for (const [f] of IMPORT_FIELDS) if (map[f] !== undefined && map[f] !== '') r[f] = (cells[map[f]] || '').trim() || null
    if (r.postcode) r.postcode = r.postcode.toUpperCase()
    r.services = r.services ? r.services.split(/[,;|]+/).map((x) => x.trim()).filter(Boolean) : []
    r.areas = r.areas ? r.areas.split(/[\s,;|]+/).map((x) => x.trim().toUpperCase()).filter(Boolean) : []
    return r
  }).filter((r) => r.business_name)

  async function go() {
    setBusy(true); setError('')
    try { const n = await api.importRecords(records, networkId || null); onDone(n) } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal wide">
        <div>
          <h2 className="section-title">Import records from CSV</h2>
          <p className="small muted">One business per row, with a header row. Dialbase matches the columns it recognises; check them below.</p>
        </div>
        <input type="file" accept=".csv,text/csv,.txt" onChange={pickFile} />
        {rows && (
          <>
            <div className="form-grid">
              {IMPORT_FIELDS.map(([f, label]) => (
                <label key={f} className="field"><span>{label}{f === 'business_name' ? ' (required)' : ''}</span>
                  <select className="input" value={map[f] ?? ''} onChange={(e) => setMap({ ...map, [f]: e.target.value === '' ? '' : Number(e.target.value) })}>
                    <option value="">Don't import</option>
                    {headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="field"><span>Add these records to a network</span>
              <select className="input" value={networkId} onChange={(e) => setNetworkId(e.target.value)}>
                <option value="">No network</option>
                {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={tps} onChange={(e) => setTps(e.target.checked)} />This list has already been screened against TPS/CTPS</label>
            <div className="table-wrap">
              <table>
                <thead><tr>{IMPORT_FIELDS.filter(([f]) => map[f] !== undefined && map[f] !== '').map(([f, l]) => <th key={f}>{l}</th>)}</tr></thead>
                <tbody>{records.slice(0, 5).map((r, i) => (
                  <tr key={i}>{IMPORT_FIELDS.filter(([f]) => map[f] !== undefined && map[f] !== '').map(([f]) => <td key={f} className="small">{Array.isArray(r[f]) ? r[f].join(', ') : r[f] || ''}</td>)}</tr>
                ))}</tbody>
              </table>
            </div>
            <p className="small muted">{records.length} of {body.length} rows will be imported{body.length > records.length ? ' (rows without a business name are skipped)' : ''}.</p>
          </>
        )}
        {error && <div className="error">{error}</div>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={!records.length || busy} onClick={go}>{busy ? 'Importing…' : `Import ${records.length || ''} records`}</button>
        </div>
      </div>
    </div>
  )
}
