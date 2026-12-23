import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { AREA_STATES, STATUSES, STATUS_LABEL, areaBreakdown, byActivity } from '../../lib/constants.js'
import { useApp } from '../../App.jsx'

const ORDERS = [['area.asc', 'Area A–Z'], ['activity.asc', 'Least activity'], ['activity.desc', 'Most activity']]
const COLUMN = { ...STATUS_LABEL, area: 'Area', state: 'Progress', total: 'Records' }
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

  const stateIndex = (r) => AREA_STATES.findIndex((s) => s.id === r.state)
  const compare = (a, b) => (sort === 'area' ? a.area.localeCompare(b.area)
    : sort === 'activity' ? byActivity(a, b)
      : sort === 'state' ? stateIndex(a) - stateIndex(b) : a[sort] - b[sort])
  const order = `${sort}.${dir}`
  const shown = rows.filter((r) => !state || r.state === state)
    .sort((a, b) => compare(a, b) * (dir === 'desc' ? -1 : 1) || a.area.localeCompare(b.area))
  const net = networkId ? `&network=${networkId}` : ''

  // Opens AI Add record with these areas ready to search. Businesses already saved are left unticked there.
  const scan = (list) => `/admin?ai=1&areas=${list.length === rows.length ? 'all' : list.join(',')}${net}`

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
        <div className="row">
          <select className="input" style={{ width: 'auto' }} aria-label="Order" value={order} onChange={(e) => setParam('sort', e.target.value)}>
            {ORDERS.map(([v, l]) => <option key={v} value={v}>Order: {l}</option>)}
            {!ORDERS.some(([v]) => v === order) && <option value={order}>Order: {COLUMN[sort]} {dir === 'asc' ? '↑' : '↓'}</option>}
          </select>
          <select className="input" style={{ width: 'auto' }} aria-label="Network" value={networkId} onChange={(e) => setParam('network', e.target.value)}>
            <option value="">Network: All</option>
            {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </div>
      </div>

      <ProgressBar rows={rows} />

      <div className="table-wrap areas">
        <table>
          <thead>
            <tr>{head('area', 'Area')}{head('state', 'Progress')}{head('total', 'Records', true)}{head('activity', 'Calls', true)}{STATUSES.map((s) => head(s.id, s.label, true))}<th className="fill">{shown.length > 0 && <Link to={scan(shown.map((r) => r.area))}>{shown.length === rows.length ? 'Rescan all' : `Rescan ${shown.length} ${shown.length === 1 ? 'area' : 'areas'}`}</Link>}</th></tr>
          </thead>
          <tbody>
            {!state && (
              <tr className="total">
                <th scope="row">All records</th><td /><td className="num"><b>{all.total}</b></td><td className="num"><b>{all.calls}</b></td>{cells(all)}<td />
              </tr>
            )}
            {shown.map((r) => {
              const to = `/admin?district=${r.area}${net}`
              return (
                <tr key={r.area}>
                  <th scope="row"><b>{r.area}</b> <span>{r.name}</span></th>
                  <td><span className={`state is-${r.state}`}>{STATE[r.state].label}</span></td>
                  <td className="num">{r.total ? <Link to={to} aria-label={`${r.area}: all ${r.total} records`}>{r.total}</Link> : <span className="zero">0</span>}</td>
                  <td className="num">{r.calls || <span className="zero">0</span>}</td>
                  {cells(r, to, r.area)}
                  <td className="fill"><Link to={scan([r.area])} aria-label={`${r.total ? 'Rescan' : 'Find businesses in'} ${r.name}`}>{r.total ? 'Rescan' : 'Find businesses'}</Link></td>
                </tr>
              )
            })}
            {!state && unplaced.total > 0 && (
              <tr>
                <th scope="row"><span>No UK postcode area</span></th><td /><td className="num">{unplaced.total}</td><td className="num">{unplaced.calls}</td>{cells(unplaced)}<td />
              </tr>
            )}
            {!shown.length && <tr><td colSpan={STATUSES.length + 5} className="small muted">No areas here.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="caption">A record counts in the area it's based in and in every area it covers, so the rows can add up to more than All records. Activity is calls made; ties go by records moved on from New.</p>
    </div>
  )
}

// One bar split by progress outcome, as a share of all areas. Furthest along on the left, gaps on the right.
// Small slices are kept wide enough for their title, so they look bigger than their share.
function ProgressBar({ rows }) {
  const parts = [...AREA_STATES].reverse().map((s) => ({ ...s, n: rows.filter((r) => r.state === s.id).length }))
    .map((s) => ({ ...s, share: (s.n / rows.length) * 100 }))
  const pct = (v) => (v > 0 && v < 1 ? '<1%' : v > 99 && v < 100 ? '>99%' : `${Math.round(v)}%`)
  return (
    <div className="mix-bar">
      {parts.filter((p) => p.n).map((p) => (
        <span key={p.id} className={`mix-${p.id}`} style={{ flexGrow: p.n }} title={`${p.n} of ${rows.length} areas: ${p.hint}`}>{p.label} <b>{pct(p.share)}</b></span>
      ))}
    </div>
  )
}
