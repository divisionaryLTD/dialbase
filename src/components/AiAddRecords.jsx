import { useEffect, useState } from 'react'
import { api, normName, normPhone } from '../lib/api.js'
import { useApp } from '../App.jsx'
import { IconSparkle } from './Icons.jsx'

// AI Add record: search Google for businesses, let AI fill in the records, pick which to add.
export default function AiAddRecords({ onDone, onCancel, defaultNetwork = '', defaultLocation = '' }) {
  const { networks } = useApp()
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState(defaultLocation)
  const [networkId, setNetworkId] = useState(defaultNetwork)
  const [lookupWebsites, setLookupWebsites] = useState(true)
  const [results, setResults] = useState(null)
  const [picked, setPicked] = useState({})
  const [next, setNext] = useState(null)
  const [ai, setAi] = useState(true)
  const [keys, setKeys] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const netName = Object.fromEntries(networks.map((n) => [n.id, n.name]))

  useEffect(() => { api.existingKeys().then(setKeys).catch(() => setKeys({ names: new Set(), phones: new Set() })) }, [])

  // Pre-fill "what" from the chosen network's name, if empty.
  useEffect(() => {
    if (!query && networkId && netName[networkId]) setQuery(netName[networkId].toLowerCase())
  }, [networkId]) // eslint-disable-line react-hooks/exhaustive-deps

  const isDup = (r) => keys && (keys.names.has(normName(r.business_name)) || (normPhone(r.phone).length >= 9 && keys.phones.has(normPhone(r.phone))))

  async function search(e, pageToken) {
    e?.preventDefault()
    setBusy(pageToken ? 'more' : 'search'); setError('')
    try {
      const res = await api.aiSearch({
        query, location, networkId: networkId || undefined, lookupWebsites, pageToken: pageToken || undefined,
        networks: networks.map((n) => ({ id: n.id, name: n.name, services: n.services || [] })),
      })
      const seen = new Set((pageToken ? results : []).map((r) => r.place_id))
      const fresh = res.results.filter((r) => !seen.has(r.place_id))
      const list = pageToken ? [...results, ...fresh] : fresh
      setResults(list)
      setPicked((p) => ({ ...(pageToken ? p : {}), ...Object.fromEntries(fresh.map((r) => [r.place_id, r.relevant && !isDup(r)])) }))
      setNext(res.nextPageToken); setAi(res.ai)
    } catch (err) { setError(err.message) }
    setBusy('')
  }

  const chosen = (results || []).filter((r) => picked[r.place_id])

  function toRecord(r) {
    const ids = [...new Set([...(networkId ? [networkId] : []), ...(r.network_ids || [])])]
    const notes = [
      `Found with AI Add record (Google${location ? `: "${query}" in ${location}` : `: "${query}"`}) on ${new Date().toLocaleDateString('en-GB')}.`,
      r.category && `Category: ${r.category}`,
      r.address && `Address: ${r.address}`,
      r.website && `Website: ${r.website}`,
      r.maps_url && `Google Maps: ${r.maps_url}`,
    ].filter(Boolean).join('\n')
    return {
      business_name: r.business_name, contact_name: r.contact_name || null, phone: r.phone || null, email: r.email || null,
      postcode: r.postcode || null, areas: r.areas || [], status: 'new', tps_checked: false, on_tps: false, consent: false,
      networks: ids.map((id) => ({ network_id: id, services: r.services?.[id] || [] })), notes,
    }
  }

  async function add() {
    setBusy('add'); setError('')
    try { const n = await api.addRecords(chosen.map(toRecord)); onDone(n) } catch (err) { setError(err.message); setBusy('') }
  }

  const setAll = (on) => setPicked(Object.fromEntries((results || []).map((r) => [r.place_id, on && !isDup(r)])))

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="modal wide">
        <div>
          <h2 className="section-title row" style={{ gap: 8 }}><IconSparkle />AI Add record</h2>
          <p className="small muted">Search Google for businesses. Dialbase reads each one's listing and website, fills in the record and matches it to your networks. Tick the ones you want and add them.</p>
        </div>

        <form className="stack" style={{ gap: 12 }} onSubmit={search}>
          <div className="form-grid">
            <label className="field"><span>What kind of business?</span>
              <input className="input" required autoFocus placeholder="e.g. plumbers, boiler engineers" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <label className="field"><span>Where?</span>
              <input className="input" placeholder="Town, city or postcode, e.g. Chichester or TS12" value={location} onChange={(e) => setLocation(e.target.value)} /></label>
            <label className="field"><span>Add to network</span>
              <select className="input" value={networkId} onChange={(e) => setNetworkId(e.target.value)}>
                <option value="">Let AI match networks</option>
                {networks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </label>
            <div className="stack" style={{ gap: 2, justifyContent: 'flex-end' }}>
              <label className="check"><input type="checkbox" checked={lookupWebsites} onChange={(e) => setLookupWebsites(e.target.checked)} />Read websites for email and contact name</label>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn primary" disabled={!!busy || !query.trim()}>{busy === 'search' ? (lookupWebsites ? 'Searching and reading websites…' : 'Searching…') : results ? 'Search again' : 'Search Google'}</button>
          </div>
        </form>

        {error && <div className="error">{error}</div>}

        {results && (results.length === 0 ? (
          <div className="card empty"><p className="small muted">No businesses found. Try a different search or a wider area.</p></div>
        ) : (
          <div className="stack" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="small muted">{results.length} found · {chosen.length} selected{!ai && ' · AI matching off (no ANTHROPIC_API_KEY), so check networks and services after adding'}</span>
              <span className="row" style={{ gap: 4 }}>
                <button type="button" className="btn ghost" onClick={() => setAll(true)}>Select all</button>
                <button type="button" className="btn ghost" onClick={() => setAll(false)}>Select none</button>
              </span>
            </div>
            <div className="stack" style={{ gap: 6 }}>
              {results.map((r) => {
                const dup = isDup(r)
                const ids = [...new Set([...(networkId ? [networkId] : []), ...(r.network_ids || [])])]
                return (
                  <label key={r.place_id} className={`net-pick ${picked[r.place_id] ? 'on' : ''}`} style={{ cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <input type="checkbox" style={{ marginTop: 3 }} checked={!!picked[r.place_id]} onChange={(e) => setPicked({ ...picked, [r.place_id]: e.target.checked })} />
                    <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        <span className="cell-main">{r.business_name}</span>
                        {r.category && <span className="caption">{r.category}</span>}
                        {dup && <span className="badge draft">Already in Dialbase</span>}
                        {!r.relevant && <span className="badge not_interested">May not match your search</span>}
                      </div>
                      <div className="small" style={{ overflowWrap: 'anywhere' }}>
                        {[r.contact_name, r.phone || 'No phone', r.email || 'No email', r.postcode].filter(Boolean).join(' · ')}
                      </div>
                      <div className="caption">
                        {ids.length ? ids.map((id) => `${netName[id]}${r.services?.[id]?.length ? ` (${r.services[id].join(', ')})` : ''}`).join(' · ') : 'No network'}
                        {r.areas?.length ? ` · Covers ${r.areas.join(', ')}` : ''}
                      </div>
                    </div>
                  </label>
                )
              })}
            </div>
            {next && (
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn" disabled={!!busy} onClick={() => search(null, next)}>{busy === 'more' ? 'Loading…' : 'Load more'}</button>
              </div>
            )}
            <p className="caption">Added records start as New and Draft until they have a contact name, phone and email, and aren't marked as TPS/CTPS-checked: check each number before calling. The Google listing and website go in the record's notes.</p>
          </div>
        ))}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" disabled={busy === 'add'} onClick={onCancel}>Cancel</button>
          {results?.length > 0 && <button type="button" className="btn primary" disabled={!chosen.length || !!busy} onClick={add}>{busy === 'add' ? 'Adding…' : `Add ${chosen.length || ''} ${chosen.length === 1 ? 'record' : 'records'}`}</button>}
        </div>
      </div>
    </div>
  )
}
