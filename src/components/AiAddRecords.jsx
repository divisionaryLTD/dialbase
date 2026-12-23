import { useEffect, useRef, useState } from 'react'
import { api, normName, normPhone } from '../lib/api.js'
import { AREA_NAMES, NATIONAL_WORDS, UK_POSTCODE_AREAS, areaBreakdown } from '../lib/constants.js'
import { useApp } from '../App.jsx'
import { IconSparkle } from './Icons.jsx'

const LAST = 'dialbase-ai-query' // the last search, kept in this browser so rescans start with it
const FEW = 10
const AT_ONCE = 5 // areas searched at the same time
const SHOW = 100 // results drawn at first, and with each "Show more"
const placeName = (a) => AREA_NAMES[a].replace(/ \(.*\)$/, '')

// "All", "National" or a list of postcode areas ("AB, PO, TS") → the areas to search one by one.
function areasIn(text) {
  const words = text.toUpperCase().split(/[\s,;]+/).filter(Boolean)
  if (words.length === 1 && NATIONAL_WORDS.includes(words[0])) return UK_POSTCODE_AREAS
  return words.length && words.every((w) => UK_POSTCODE_AREAS.includes(w)) ? [...new Set(words)] : null
}

const areasName = (list) => (list.length === UK_POSTCODE_AREAS.length ? `All ${list.length} UK areas` : list.length === 1 ? `${list[0]} ${placeName(list[0])}` : list.length > 12 ? `${list.length} areas` : list.join(', '))

// AI Add record: search Google for businesses, let AI fill in the records, pick which to add.
export default function AiAddRecords({ onDone, onCancel, defaultNetwork = '', defaultLocation = '', defaultAreas = '' }) {
  const { networks } = useApp()
  const [query, setQuery] = useState(() => { try { return (!defaultNetwork && localStorage.getItem(LAST)) || '' } catch { return '' } })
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
  const [areas, setAreas] = useState(() => areasIn(defaultAreas)) // the areas to search, when it's more than one place
  const [areasLabel, setAreasLabel] = useState(() => (areas ? areasName(areas) : ''))
  const [pages, setPages] = useState(3)
  const [left, setLeft] = useState(null) // areas still to do in this run
  const [show, setShow] = useState(SHOW)
  const run = useRef(null)
  const netName = Object.fromEntries(networks.map((n) => [n.id, n.name]))

  useEffect(() => { api.existingKeys().then(setKeys).catch(() => setKeys({ names: new Set(), phones: new Set() })) }, [])

  // Pre-fill "what" from the chosen network's name, if empty.
  useEffect(() => {
    if (!query && networkId && netName[networkId]) setQuery(netName[networkId].toLowerCase())
  }, [networkId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Don't lose a long search by closing the tab, or keep searching once this is closed.
  const unsaved = !!left && results?.length > 0
  useEffect(() => {
    if (!unsaved && busy !== 'areas') return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved, busy])
  useEffect(() => () => { if (run.current) run.current.stop = true }, [])
  const close = () => { if (!unsaved || window.confirm(`Close without adding? The ${results.length} businesses found will be lost.`)) onCancel() }

  const chooseAreas = (list, label) => { setAreas(list); setAreasLabel(label); setLeft(null); setResults(null); setNext(null); setError('') }
  // Areas with fewer than `max` records (in the chosen network, if there is one).
  async function chooseUnder(max) {
    setError('')
    try {
      const { rows } = areaBreakdown(await api.listForAreas(), networkId)
      const list = rows.filter((r) => r.total < max).map((r) => r.area)
      if (!list.length) return setError(`Every area already has ${max === 1 ? 'a record' : `${max} or more records`}${networkId ? ` in ${netName[networkId]}` : ''}.`)
      chooseAreas(list, `${list.length} ${list.length === 1 ? 'area' : 'areas'} with ${max === 1 ? 'no' : `under ${max}`} ${networkId ? `${netName[networkId]} ` : ''}records`)
    } catch (err) { setError(err.message) }
  }
  function onSubmit(e) {
    e.preventDefault()
    try { localStorage.setItem(LAST, query.trim()) } catch { /* storage off */ }
    const typed = areas ? null : areasIn(location)
    if (typed) chooseAreas(typed, areasName(typed))
    else if (areas) searchAreas(areas, true)
    else search()
  }

  // Searches each area in turn, a few at a time. Can be stopped and carried on.
  async function searchAreas(list, fresh) {
    const job = { stop: false }
    run.current = job
    setBusy('areas'); setError(''); setNext(null)
    const found = new Map((fresh ? [] : results).map((r) => [r.place_id, r]))
    const byPhone = new Map([...found.values()].map((r) => [normPhone(r.phone), r.place_id]))
    const todo = [...list]
    const undone = new Set(list)
    let fails = 0
    if (fresh) { setResults([]); setPicked({}); setShow(SHOW); setAi(true) }
    setLeft([...undone])

    const one = async (area) => {
      let pageToken
      for (let page = 0; page < pages && !job.stop; page++) {
        const res = await api.aiSearch({
          query, location: placeName(area), area, networkId: networkId || undefined, lookupWebsites, pageToken,
          networks: networks.map((n) => ({ id: n.id, name: n.name, services: n.services || [] })),
        })
        const added = []
        for (const r of res.results) {
          // The same business often turns up in neighbouring areas: keep one, covering them all.
          const phone = normPhone(r.phone)
          const id = found.has(r.place_id) ? r.place_id : phone.length >= 9 ? byPhone.get(phone) : null
          if (id) { const old = found.get(id); found.set(id, { ...old, areas: [...new Set([...old.areas, ...r.areas])] }); continue }
          found.set(r.place_id, { ...r, found_in: placeName(area) }); byPhone.set(phone, r.place_id); added.push(r)
        }
        setResults([...found.values()])
        setPicked((p) => ({ ...p, ...Object.fromEntries(added.map((r) => [r.place_id, r.relevant && !isDup(r)])) }))
        if (!res.ai) setAi(false)
        pageToken = res.nextPageToken
        if (!pageToken) return true
      }
      return !job.stop
    }
    const worker = async () => {
      while (todo.length && !job.stop) {
        const area = todo.shift()
        try {
          if (await one(area)) { undone.delete(area); fails = 0; if (!job.stop) setLeft([...undone]) }
        } catch (err) {
          setError(`${placeName(area)}: ${err.message}`)
          if (++fails >= 3) job.stop = true // something's wrong for every area, so don't keep trying
        }
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    setLeft([...undone]); setBusy('')
  }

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
      `Found with AI Add record (Google${r.found_in || location ? `: "${query}" in ${r.found_in || location}` : `: "${query}"`}) on ${new Date().toLocaleDateString('en-GB')}.`,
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
    try { const n = await api.addRecords(chosen.map(toRecord)); onDone(n) } catch (err) {
      setError(`${err.message} Some may have been added already; those are now unticked.`)
      // Check again, so trying a second time can't add the same ones twice.
      const now = await api.existingKeys().catch(() => null)
      if (now) {
        setKeys(now)
        setPicked((p) => Object.fromEntries(results.map((r) => [r.place_id, p[r.place_id] && !now.names.has(normName(r.business_name)) && !now.phones.has(normPhone(r.phone))])))
      }
      setBusy('')
    }
  }

  const setAll = (on) => setPicked(Object.fromEntries((results || []).map((r) => [r.place_id, on && !isDup(r)])))

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && close()}>
      <div className="modal wide">
        <div>
          <h2 className="section-title row" style={{ gap: 8 }}><IconSparkle />AI Add record</h2>
          <p className="small muted">Search Google for businesses. Dialbase reads each one's listing and website, fills in the record and matches it to your networks. Tick the ones you want and add them.</p>
        </div>

        <form className="stack" style={{ gap: 12 }} onSubmit={onSubmit}>
          <div className="form-grid">
            <label className="field"><span>What kind of business?</span>
              <input className="input" required autoFocus placeholder="e.g. plumbers, boiler engineers" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <div className="field"><span>Where?</span>
              {areas ? (
                <div className="tag-input"><span className="tag" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{areasLabel}<button type="button" aria-label="Search one place instead" disabled={!!busy} onClick={() => { if (!unsaved || window.confirm('Clear these results?')) { chooseAreas(null, ''); setLocation('') } }}>×</button></span></div>
              ) : (
                <>
                  <input className="input" aria-label="Where?" placeholder="Town, postcode, areas like AB, PO, or All" value={location} onChange={(e) => setLocation(e.target.value)} />
                  <div className="chips">
                    <button type="button" className="chip" disabled={!!busy} onClick={() => chooseAreas(UK_POSTCODE_AREAS, `All ${UK_POSTCODE_AREAS.length} UK areas`)}>All {UK_POSTCODE_AREAS.length} areas</button>
                    <button type="button" className="chip" disabled={!!busy} onClick={() => chooseUnder(1)}>Areas with no records</button>
                    <button type="button" className="chip" disabled={!!busy} onClick={() => chooseUnder(FEW)}>Areas with under {FEW}</button>
                  </div>
                </>
              )}</div>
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
          {areas && (
            <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
              <p className="caption" style={{ flex: '1 1 320px' }}>Up to {(areas.length * pages).toLocaleString('en-GB')} Google searches. Google gives 1,000 free a month, then charges for each one. Keep this tab open while it runs.</p>
              <select className="input" style={{ width: 'auto' }} aria-label="How many per area" disabled={!!busy} value={pages} onChange={(e) => setPages(Number(e.target.value))}>
                <option value={3}>Up to 60 per area</option>
                <option value={1}>Up to 20 per area</option>
              </select>
            </div>
          )}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn primary" disabled={!!busy || !query.trim() || !keys}>{areas ? (busy === 'areas' ? 'Searching…' : `Search ${areas.length} ${areas.length === 1 ? 'area' : 'areas'}`) : busy === 'search' ? (lookupWebsites ? 'Searching and reading websites…' : 'Searching…') : results ? 'Search again' : 'Search Google'}</button>
          </div>
        </form>

        {error && <div className="error">{error}</div>}

        {areas && left && (
          <div className="stack" style={{ gap: 8 }} role="status">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="small">{!busy && left.length > 0 ? 'Stopped: ' : ''}{areas.length - left.length} of {areas.length} {areas.length === 1 ? 'area' : 'areas'} searched</span>
              {busy === 'areas'
                ? <button type="button" className="btn sm" onClick={() => { run.current.stop = true; setBusy('stopping') }}>Stop</button>
                : left.length > 0 && <button type="button" className="btn sm" disabled={!!busy} onClick={() => searchAreas(left, false)}>{busy === 'stopping' ? 'Stopping…' : `Carry on with the other ${left.length}`}</button>}
            </div>
            <div className="bar"><i style={{ width: `${((areas.length - left.length) / areas.length) * 100}%` }} /></div>
          </div>
        )}

        {results && !(busy === 'areas' && !results.length) && (results.length === 0 ? (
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
              {results.slice(0, areas ? show : undefined).map((r) => {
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
            {areas && results.length > show && (
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn" onClick={() => setShow(show + SHOW)}>Show more ({(results.length - show).toLocaleString('en-GB')} hidden)</button>
              </div>
            )}
            {next && (
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn" disabled={!!busy} onClick={() => search(null, next)}>{busy === 'more' ? 'Loading…' : 'Load more'}</button>
              </div>
            )}
            <p className="caption">Added records start as New and Draft until they have a contact name, phone and email, and aren't marked as TPS/CTPS-checked: check each number before calling. The Google listing and website go in the record's notes.</p>
          </div>
        ))}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn ghost" disabled={busy === 'add'} onClick={close}>Cancel</button>
          {results?.length > 0 && <button type="button" className="btn primary" disabled={!chosen.length || !!busy} onClick={add}>{busy === 'add' ? 'Adding…' : `Add ${chosen.length || ''} ${chosen.length === 1 ? 'record' : 'records'}`}</button>}
        </div>
      </div>
    </div>
  )
}
