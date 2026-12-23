import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { AREA_STATES, STATUSES, areaBreakdown } from '../../lib/constants.js'
import { useApp } from '../../App.jsx'

const STATE = Object.fromEntries(AREA_STATES.map((s) => [s.id, s]))

// Every UK postcode area in one table: how many records are at each status, and where the gaps are.
export default function Areas() {
  const { networks } = useApp()
  const [params, setParams] = useSearchParams()
  const [records, setRecords] = useState(null)
  const [error, setError] = useState('')
  const networkId = params.get('network') || ''
  const state = STATE[params.get('state')] ? params.get('state') : ''
  const [sort, dir] = (params.get('sort') || 'area.asc').split('.')

  useEffect(() => { api.listForAreas().then(setRecords).catch((e) => setError(e.message)) }, [])

  const { rows, all, unplaced } = useMemo(() => areaBreakdown(records || [], networkId), [records, networkId])

  // Kept in the address, so Back from a record list returns to the same view.
  const setParam = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }) }
  const sortBy = (k) => {
    const first = k === 'area' || k === 'state' ? 'asc' : 'desc'
    setParam('sort', `${k}.${sort === k ? (dir === 'asc' ? 'desc' : 'asc') : first}`)
  }

  if (error) return <div className="error">{error}</div>
  if (!records) return <div className="loading">Loading…</div>

  const order = (r) => (sort === 'state' ? AREA_STATES.findIndex((s) => s.id === r.state) : r[sort])
  const shown = rows.filter((r) => !state || r.state === state)
    .sort((a, b) => (sort === 'area' ? a.area.localeCompare(b.area) : order(a) - order(b)) * (dir === 'desc' ? -1 : 1) || a.area.localeCompare(b.area))
  const net = networkId ? `&network=${networkId}` : ''

  const head = (k, label, num) => (
    <th key={k} className={num ? 'num' : ''} aria-sort={sort === k ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button onClick={() => sortBy(k)}>{label}<i aria-hidden="true">{sort === k ? (dir === 'asc' ? '↑' : '↓') : ''}</i></button>
    </th>
  )
  const cells = (c, to, label) => STATUSES.map((s) => (
    <td key={s.id} className="num">
      {!c[s.id] ? <span className="zero">0</span>
        : to ? <Link className={`badge ${s.id}`} to={`${to}&status=${s.id}`} aria-label={`${label}: ${c[s.id]} ${s.label}`}>{c[s.id]}</Link>
          : <span className={`badge ${s.id}`}>{c[s.id]}</span>}
    </td>
  ))

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div className="chips">
          <button className={`chip ${!state ? 'on' : ''}`} aria-pressed={!state} onClick={() => setParam('state', '')}>All areas {rows.length}</button>
          {AREA_STATES.map((s) => (
            <button key={s.id} className={`chip ${state === s.id ? 'on' : ''}`} aria-pressed={state === s.id} title={s.hint} onClick={() => setParam('state', state === s.id ? '' : s.id)}>
              {s.label} {rows.filter((r) => r.state === s.id).length}
            </button>
          ))}
        </div>
        <select className="input" style={{ width: 'auto' }} aria-label="Network" value={networkId} onChange={(e) => setParam('network', e.target.value)}>
          <option value="">Network: All</option>
          {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
      </div>

      <div className="table-wrap areas">
        <table>
          <thead>
            <tr>{head('area', 'Area')}{head('state', 'Progress')}{head('total', 'Records', true)}{STATUSES.map((s) => head(s.id, s.label, true))}<th><span className="sr-only">Fill the gap</span></th></tr>
          </thead>
          <tbody>
            {!state && (
              <tr className="total">
                <th scope="row">All records</th><td /><td className="num"><b>{all.total}</b></td>{cells(all)}<td />
              </tr>
            )}
            {shown.map((r) => {
              const to = `/admin?district=${r.area}${net}`
              return (
                <tr key={r.area}>
                  <th scope="row"><b>{r.area}</b> <span>{r.name}</span></th>
                  <td><span className={`state is-${r.state}`}>{STATE[r.state].label}</span></td>
                  <td className="num">{r.total ? <Link to={to} aria-label={`${r.area}: all ${r.total} records`}>{r.total}</Link> : <span className="zero">0</span>}</td>
                  {cells(r, to, r.area)}
                  <td className="fill">{(r.state === 'empty' || r.state === 'used_up') && <Link to={`/admin?ai=1&near=${encodeURIComponent(r.name)}${net}`} aria-label={`Find businesses in ${r.name}`}>Find businesses</Link>}</td>
                </tr>
              )
            })}
            {!state && unplaced.total > 0 && (
              <tr>
                <th scope="row"><span>No UK postcode area</span></th><td /><td className="num">{unplaced.total}</td>{cells(unplaced)}<td />
              </tr>
            )}
            {!shown.length && <tr><td colSpan={STATUSES.length + 4} className="small muted">No areas here.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="caption">A record counts in the area it's based in and in every area it covers, so the rows can add up to more than All records.</p>
    </div>
  )
}
