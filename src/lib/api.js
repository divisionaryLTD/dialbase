// All data access goes through this file.
// With Supabase keys set (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) it uses Supabase.
// Without them the app runs in demo mode, keeping data in this browser only.
//
// Everything is scoped to the current organisation: call api.setOrg(id) after sign-in.
import { createClient } from '@supabase/supabase-js'
import { currentSubscription, makeKeys, timeZone } from './push.js'
import { QUEUE_STATUSES, JOINED_STATUSES, DEFAULT_SETTINGS, applyOutcome, districtOf, isDraft, isAnswered, isPostcodeArea, coversTarget, districtsIn } from './constants.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const DEMO = !url || !key
export const supabase = DEMO ? null : createClient(url, key)

let ORG = null
const needOrg = () => { if (!ORG) throw new Error('Choose an organisation first'); return ORG }

const RECORD_FIELDS = ['business_name', 'contact_name', 'phone', 'email', 'postcode', 'areas',
  'status', 'tps_checked', 'on_tps', 'consent', 'notes', 'next_call_at']

function pick(obj) {
  const out = {}
  for (const k of RECORD_FIELDS) if (k in obj) out[k] = obj[k] === '' ? null : obj[k]
  if ('business_name' in out && out.business_name === null) out.business_name = ''
  if ('areas' in out) out.areas = cleanAreas(out.areas)
  return out
}

export function cleanAreas(a) {
  const list = Array.isArray(a) ? a : String(a || '').split(/[\s,;]+/)
  return [...new Set(list.map((x) => x.trim().toUpperCase()).filter(Boolean))]
}

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

// Every row of a query. Supabase returns at most 1,000 rows per request, so this keeps asking
// until there are no more. `query` must start a fresh query with a fixed order each time.
async function allRows(query) {
  const out = []
  for (;;) {
    const rows = check(await query().range(out.length, out.length + 999))
    if (!rows.length) return out
    out.push(...rows)
  }
}

// Features and requests have their own tables. Say so plainly if one hasn't been added in Supabase yet.
function checkFeatures(res, what = 'Feature requests aren\'t', file = '20261223000000_feature_requests.sql') {
  if (res.error && (['42P01', 'PGRST205'].includes(res.error.code))) {
    throw new Error(`${what} switched on yet. Run supabase/migrations/${file} in Supabase, then reload this page.`)
  }
  return check(res)
}

const checkFeedback = (res) => checkFeatures(res, 'Ratings and notes aren\'t', '20261223010000_feature_feedback.sql')

// Inserts records with their source (manual / ai_add / csv_import). If the source column
// hasn't been added in Supabase yet (migration 20261220000000_record_source.sql), it saves without it.
async function insertRecords(rows, finish) {
  const res = await finish(supabase.from('records').insert(rows))
  if (res.error && /source/i.test(res.error.message)) return check(await finish(supabase.from('records').insert(rows.map(({ source, ...r }) => r))))
  return check(res)
}

// Supabase returns links as record_networks; the app uses record.networks.
const fromRow = (r) => (r ? { ...r, networks: (r.record_networks || []).map((l) => ({ network_id: l.network_id, services: l.services || [] })), record_networks: undefined } : r)
const REC_SELECT = '*, record_networks(network_id, services)'
const netFromRow = (n) => ({ ...n, fields: (n.network_fields || []).sort((a, b) => a.sort - b.sort), network_fields: undefined })

// Notifications (More → Notifications).
const DEVICE_COLS = 'id, endpoint, label, last_status, last_at, created_at'
const timesFor = (p) => (p ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k.endsWith('_time') ? v.slice(0, 5) : v])) : {})
function checkNotify(res) {
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(res.error?.code)) throw new Error('Notifications isn\'t switched on yet. Run supabase/migrations/20261224200000_notifications.sql in Dialbase\'s Supabase project, then reload this page.')
  return check(res)
}
// Signing out stops this device getting your notifications.
async function forgetDevice() {
  const sub = await currentSubscription()
  if (!sub) return
  await supabase.from('push_devices').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
const NOTIFY_DEFAULTS = { callbacks: true, callback_lead: 5, summary: true, summary_time: '08:45' }

// ---------------------------------------------------------------- Supabase
const remote = {
  async session() { const { data } = await supabase.auth.getSession(); return data.session },
  onAuth(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => cb(s))
    return () => data.subscription.unsubscribe()
  },
  async signIn(email, password) { check(await supabase.auth.signInWithPassword({ email, password })) },
  async signUp(email, password) {
    const d = check(await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }))
    return { needsConfirm: !d.session }
  },
  async magicLink(email) { check(await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })) },
  async signOut() {
    // Never let a slow connection stop you signing out.
    await Promise.race([forgetDevice().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))])
    await supabase.auth.signOut()
  },

  // organisations
  async listOrgs() { return check(await supabase.from('organisations').select('id, name').order('name')) },
  async createOrg(name) { return check(await supabase.rpc('create_organisation', { org_name: name })) },
  async renameOrg(id, name) { check(await supabase.from('organisations').update({ name }).eq('id', id)) },

  // networks
  async listNetworks() {
    const rows = check(await supabase.from('networks').select('*, network_fields(*)').eq('org_id', needOrg()).order('name'))
    return rows.map(netFromRow)
  },
  async saveNetwork(n) {
    const org = needOrg()
    const row = { name: n.name.trim(), services: n.services || [], target_areas: cleanAreas(n.target_areas) }
    const saved = n.id
      ? check(await supabase.from('networks').update(row).eq('id', n.id).select().single())
      : check(await supabase.from('networks').insert({ ...row, org_id: org }).select().single())
    if (n.fields) {
      const keep = n.fields.filter((f) => f.id && !String(f.id).startsWith('new-')).map((f) => f.id)
      let del = supabase.from('network_fields').delete().eq('network_id', saved.id)
      if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`)
      check(await del)
      for (const [i, f] of n.fields.entries()) {
        const fr = { network_id: saved.id, org_id: org, label: f.label.trim(), type: f.type, options: f.options || [],
          ask_on_call: !!f.ask_on_call, required_to_verify: !!f.required_to_verify, sort: i }
        if (keep.includes(f.id)) check(await supabase.from('network_fields').update(fr).eq('id', f.id))
        else check(await supabase.from('network_fields').insert(fr))
      }
    }
    return saved
  },
  async deleteNetwork(id) { check(await supabase.from('networks').delete().eq('id', id)) },
  async getAnswers(recordId) {
    const rows = check(await supabase.from('record_answers').select('field_id, value').eq('record_id', recordId))
    return Object.fromEntries(rows.map((r) => [r.field_id, r.value]))
  },
  async saveAnswers(recordId, answers) {
    const org = needOrg()
    const set = Object.entries(answers).filter(([, v]) => isAnswered(v))
    const clear = Object.entries(answers).filter(([, v]) => !isAnswered(v)).map(([k]) => k)
    if (set.length) check(await supabase.from('record_answers').upsert(set.map(([field_id, value]) => ({ record_id: recordId, field_id, org_id: org, value, updated_at: new Date().toISOString() }))))
    if (clear.length) check(await supabase.from('record_answers').delete().eq('record_id', recordId).in('field_id', clear))
  },

  // records
  async listRecords({ search = '', status = '', district = '', networkId = '', draft = false, source = '', limit = 500 } = {}) {
    let q = supabase.from('records')
      .select(networkId ? '*, record_networks!inner(network_id, services)' : REC_SELECT)
      .eq('org_id', needOrg()).order('updated_at', { ascending: false }).limit(limit)
    if (networkId) q = q.eq('record_networks.network_id', networkId)
    if (status) q = q.eq('status', status)
    if (draft) q = q.eq('is_draft', true)
    if (source) q = q.eq('source', source)
    if (district && isPostcodeArea(district)) q = q.or(`district.eq.${district},district.match.^${district}[0-9],areas.ov.{${districtsIn(district).join(',')}}`)
    else if (district) q = q.or(`district.eq.${district},areas.cs.{${district}}`)
    const s = search.trim().replace(/[%,()]/g, ' ')
    if (s) q = q.or(['business_name', 'contact_name', 'phone', 'email', 'postcode'].map((f) => `${f}.ilike.%${s}%`).join(','))
    return check(await q).map(fromRow)
  },
  // Every record, with just what the Areas breakdown needs.
  async listForAreas() {
    const org = needOrg()
    return (await allRows(() => supabase.from('records').select('id, status, district, areas, call_count, record_networks(network_id)').eq('org_id', org).order('id'))).map(fromRow)
  },
  async getRecord(id) { return fromRow(check(await supabase.from('records').select(REC_SELECT).eq('id', id).single())) },
  async findDuplicates(name, exceptId) {
    const n = (name || '').trim()
    if (n.length < 3) return []
    let q = supabase.from('records').select('id, business_name, status').eq('org_id', needOrg()).ilike('business_name', n.replace(/[%_]/g, ''))
    if (exceptId) q = q.neq('id', exceptId)
    return check(await q.limit(5))
  },
  async createRecord(rec) {
    const org = needOrg()
    const row = await insertRecords({ ...pick(rec), source: rec.source || 'manual', org_id: org }, (q) => q.select().single())
    if (rec.networks?.length) await remote._setLinks(row.id, rec.networks)
    return remote.getRecord(row.id)
  },
  async updateRecord(id, patch) {
    check(await supabase.from('records').update(pick(patch)).eq('id', id))
    if (patch.networks) await remote._setLinks(id, patch.networks)
    return remote.getRecord(id)
  },
  async _setLinks(recordId, links) {
    const org = needOrg()
    check(await supabase.from('record_networks').delete().eq('record_id', recordId))
    if (links.length) check(await supabase.from('record_networks').insert(links.map((l) => ({ record_id: recordId, network_id: l.network_id, services: l.services || [], org_id: org }))))
  },
  async deleteRecord(id) { check(await supabase.from('records').delete().eq('id', id)) },
  async importRecords(rows, networkId) {
    const org = needOrg()
    let n = 0
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500)
      const inserted = await insertRecords(chunk.map((r) => ({ ...pick(r), source: 'csv_import', org_id: org })), (q) => q.select('id'))
      if (networkId) {
        check(await supabase.from('record_networks').insert(inserted.map((r, j) => ({
          record_id: r.id, network_id: networkId, org_id: org, services: chunk[j].services || [] }))))
      }
      n += chunk.length
    }
    return n
  },

  // AI Add record
  async aiSearch(params) {
    const { data } = await supabase.auth.getSession()
    return aiSearchRequest(params, data.session?.access_token)
  },
  async existingKeys() {
    const org = needOrg()
    return keysOf(await allRows(() => supabase.from('records').select('id, business_name, phone').eq('org_id', org).order('id')))
  },
  async addRecords(rows) {
    const org = needOrg()
    let n = 0
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200)
      const inserted = await insertRecords(chunk.map((r) => ({ ...pick(r), source: 'ai_add', org_id: org })), (q) => q.select('id'))
      const links = inserted.flatMap((r, j) => (chunk[j].networks || []).map((l) => ({ record_id: r.id, network_id: l.network_id, services: l.services || [], org_id: org })))
      if (links.length) check(await supabase.from('record_networks').insert(links))
      n += chunk.length
    }
    return n
  },

  // calls
  async listCalls(recordId) {
    return check(await supabase.from('calls').select('*').eq('record_id', recordId).order('created_at', { ascending: false }))
  },
  async recentCalls(limit = 20) {
    const rows = check(await supabase.from('calls').select('*, records(business_name, contact_name)').eq('org_id', needOrg()).order('created_at', { ascending: false }).limit(limit))
    return rows.map((c) => ({ ...c, business_name: c.records?.business_name, contact_name: c.records?.contact_name }))
  },
  async logCall({ record_id, outcome, notes, callback_at }) {
    check(await supabase.from('calls').insert({ org_id: needOrg(), record_id, outcome, notes: notes || null, callback_at: callback_at || null }))
    return remote.getRecord(record_id)
  },
  async queue(skip = []) {
    const now = new Date().toISOString()
    const rows = check(await supabase.from('records').select(REC_SELECT)
      .eq('org_id', needOrg()).in('status', QUEUE_STATUSES).eq('on_tps', false)
      .or(`next_call_at.is.null,next_call_at.lte.${now}`)
      .order('next_call_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
      .limit(200))
    return sortQueue(rows.map(fromRow)).filter((r) => !skip.includes(r.id))
  },
  async stats() {
    const org = needOrg()
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const [recs, today, nets] = await Promise.all([
      allRows(() => supabase.from('records').select('id,business_name,contact_name,phone,email,status,district,postcode,areas,next_call_at,last_called_at,on_tps,updated_at,created_at,call_count,record_networks(network_id,services)').eq('org_id', org).order('id')),
      supabase.from('calls').select('outcome').eq('org_id', org).gte('created_at', start.toISOString()).limit(5000),
      supabase.from('networks').select('*, network_fields(*)').eq('org_id', org).order('name'),
    ])
    return summarise(recs.map(fromRow), check(today), check(nets).map(netFromRow))
  },

  // feature requests: about Dialbase itself, so they show whichever organisation you're in
  async listFeatures() { return checkFeatures(await supabase.from('feature_requests').select('*').order('created_at', { ascending: false })) },
  async addFeature(f) { return checkFeatures(await supabase.from('feature_requests').insert({ title: f.title, details: f.details, org_id: needOrg() }).select().single()) },
  async updateFeature(id, patch) { checkFeatures(await supabase.from('feature_requests').update(patch).eq('id', id)) },
  async deleteFeature(id) { checkFeatures(await supabase.from('feature_requests').delete().eq('id', id)) },

  // your own ratings and notes on Dialbase's features
  async listFeedback() { return checkFeedback(await supabase.from('feature_feedback').select('feature_id, rating, notes')) },
  async saveFeedback(feature_id, { rating, notes }) { checkFeedback(await supabase.from('feature_feedback').upsert({ feature_id, rating, notes }, { onConflict: 'user_id,feature_id' })) },

  // settings
  async getSettings() {
    const d = check(await supabase.from('settings').select('*').eq('org_id', needOrg()).maybeSingle())
    return d ? { ...DEFAULT_SETTINGS, ...d, call_window_start: d.call_window_start.slice(0, 5), call_window_end: d.call_window_end.slice(0, 5) } : { ...DEFAULT_SETTINGS }
  },
  async saveSettings(s) {
    check(await supabase.from('settings').upsert({
      org_id: needOrg(), call_window_start: s.call_window_start, call_window_end: s.call_window_end,
      call_days: s.call_days, require_tps_check: s.require_tps_check,
    }))
  },

  // More → Notifications. Devices, choices and history belong to you, not to an organisation.
  async getNotify() {
    const [prefs, devices, recent] = await Promise.all([
      supabase.from('notify_prefs').select('*').maybeSingle(),
      supabase.from('push_devices').select(DEVICE_COLS).order('created_at'),
      supabase.from('notifications').select('id, title, body, url, created_at').order('created_at', { ascending: false }).limit(30),
    ])
    return { prefs: { ...NOTIFY_DEFAULTS, ...timesFor(checkNotify(prefs)) }, devices: checkNotify(devices), recent: checkNotify(recent) }
  },
  async listDevices() { return checkNotify(await supabase.from('push_devices').select(DEVICE_COLS).order('created_at')) },
  async saveNotifyPrefs(prefs) {
    const row = Object.fromEntries(Object.keys(NOTIFY_DEFAULTS).map((k) => [k, prefs[k]]))
    const { data } = await supabase.auth.getSession()
    checkNotify(await supabase.from('notify_prefs').upsert({ ...row, user_id: data.session?.user.id, tz: timeZone(), updated_at: new Date().toISOString() }))
  },
  // The public signing key, made by the first device to get here.
  async pushKey() {
    const have = checkNotify(await supabase.rpc('push_key'))
    if (have) return have
    const k = await makeKeys()
    return checkNotify(await supabase.rpc('push_key', { p_public: k.publicKey, p_private: k.privateKey }))
  },
  async addDevice(sub, label) {
    const { endpoint, keys } = sub.toJSON()
    checkNotify(await supabase.rpc('push_register', { p_endpoint: endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth, p_label: label, p_tz: timeZone() }))
  },
  async removeDevice(id) { checkNotify(await supabase.from('push_devices').delete().eq('id', id)) },
  async testNotify() { checkNotify(await supabase.rpc('push_test')) },
}

// ---------------------------------------------------------------- Demo (this browser only)
const LS = 'dialbase-demo-v3'
const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || seed() } catch { return seed() } }
// (demo data key bumped whenever the demo's shape changes)
const save = (db) => { try { localStorage.setItem(LS, JSON.stringify(db)) } catch { /* storage off */ } }
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
let mem = null
const db = () => (mem ||= load())
const commit = () => save(mem)
const later = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 60))

function seed() {
  const now = Date.now()
  let sort = 0
  const f = (label, type, ask_on_call, required_to_verify, options = []) => ({ id: uid(), label, type, ask_on_call, required_to_verify, options, sort: sort++ })
  const org = uid()
  const net = { Plumbing: uid(), Heating: uid(), Electrical: uid() }
  const networks = [
    { id: net.Plumbing, org_id: org, name: 'Plumbing', services: ['Repairs', 'Leaks', 'Bathrooms', 'Emergency call-outs'], target_areas: ['PO18', 'PO19', 'PO20', 'TS10', 'TS12'],
      fields: [
        f('Which other work providers have you worked for?', 'company_list', true, true, ['Checkatrade', 'MyBuilder', 'Rated People', 'HomeServe', 'Aspect']),
        f('Public liability insurance expiry', 'date', true, true),
        f('Years trading', 'number', true, false),
        f('Happy to take emergency call-outs?', 'yes_no', true, false),
      ] },
    { id: net.Heating, org_id: org, name: 'Heating', services: ['Boiler servicing', 'Boiler installs', 'Breakdowns'], target_areas: ['PO18', 'PO19', 'TS12'],
      fields: [
        f('Gas Safe registered?', 'yes_no', true, true),
        f('Gas Safe number', 'text', true, true),
        f('Which boiler brands are you accredited for?', 'choice', true, false, ['Worcester Bosch', 'Vaillant', 'Baxi', 'Ideal', 'Viessmann']),
      ] },
    { id: net.Electrical, org_id: org, name: 'Electrical', services: ['Fault finding', 'Rewires', 'EV chargers'], target_areas: ['PO19', 'TS6', 'TS10'],
      fields: [
        f('Registered with NICEIC or NAPIT?', 'choice', true, true, ['NICEIC', 'NAPIT', 'Neither']),
        f('Public liability insurance expiry', 'date', true, true),
      ] },
  ]
  const rows = [
    ['Ace Plumbing & Heating', 'Dave Morris', '01243 555 010', 'PO19 1AB', 'new', [['Plumbing', ['Repairs', 'Leaks']], ['Heating', ['Boiler servicing']]], ['PO19', 'PO20']],
    ['Brightside Electrical', 'Sarah Kent', '01243 555 011', 'PO19 7XY', 'new', [['Electrical', ['Fault finding']]], ['PO19']],
    ['Coastline Roofing', 'Mark Hill', '01287 555 012', 'TS12 1AA', 'callback', [], ['TS12']],
    ['Saltburn Locksmiths', 'Amy Shaw', '01287 555 013', 'TS12 2BB', 'interested', [], ['TS12']],
    ['Harbour Plumbing', 'Tom Price', '01243 555 014', 'PO20 8QR', 'joined', [['Plumbing', ['Repairs', 'Bathrooms']]], ['PO20', 'PO19']],
    ['North Yorks Drainage', 'Lisa Ward', '01642 555 015', 'TS10 3CD', 'new', [['Plumbing', ['Emergency call-outs']]], ['TS10']],
    ['Downs Gas Services', 'Ben Cole', '01243 555 016', 'PO18 0AA', 'joined', [['Heating', ['Boiler servicing', 'Breakdowns']]], ['PO18', 'PO19']],
    ['Redcar Handyman Co', 'Jo Bell', '01642 555 017', 'TS10 1EF', 'not_interested', [], ['TS10']],
    ['Bosham Boilers', 'Ian Reed', '01243 555 018', 'PO18 8HL', 'new', [['Heating', ['Boiler installs']]], ['PO18']],
    ['Teesside Electrics', 'Kay Lowe', '01642 555 019', 'TS6 7GH', 'callback', [['Electrical', ['Rewires', 'EV chargers']]], ['TS6', 'TS10']],
  ]
  return {
    orgs: [{ id: org, name: 'Easy Repair Network' }],
    answers: {},
    settings: { [org]: { ...DEFAULT_SETTINGS } },
    networks,
    calls: [],
    records: rows.map(([business_name, contact_name, phone, postcode, status, links, areas], i) => ({
      id: uid(), org_id: org, business_name, contact_name, phone, email: i % 3 === 1 ? null : `${contact_name.split(' ')[0].toLowerCase()}@${business_name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14)}.co.uk`, postcode, district: districtOf(postcode), areas, status,
      networks: links.map(([n, services]) => ({ network_id: net[n], services })),
      tps_checked: status !== 'new', on_tps: false, consent: status === 'joined', notes: null, source: 'manual',
      next_call_at: status === 'callback' ? new Date(now - 3600000).toISOString() : null,
      last_called_at: status === 'new' ? null : new Date(now - 86400000 * (i + 1)).toISOString(),
      call_count: status === 'new' ? 0 : 1,
      created_at: new Date(now - 86400000 * 10 + i * 1000).toISOString(),
      updated_at: new Date(now - i * 3600000).toISOString(),
    })),
  }
}

const network = (id) => (id ? db().networks.find((n) => n.id === id) : null)
const orgRecords = () => db().records.filter((r) => r.org_id === needOrg())

const local = {
  async session() { return sessionStorage.getItem('dialbase-demo-in') ? { user: { email: 'demo@dialbase.com' } } : null },
  onAuth(cb) { local._cb = cb; return () => {} },
  async signIn() { sessionStorage.setItem('dialbase-demo-in', '1'); local._cb?.({ user: { email: 'demo@dialbase.com' } }) },
  async signUp() { await local.signIn(); return { needsConfirm: false } },
  async magicLink() { await local.signIn() },
  async signOut() { sessionStorage.removeItem('dialbase-demo-in'); local._cb?.(null) },

  async listOrgs() { return later([...db().orgs].sort((a, b) => a.name.localeCompare(b.name))) },
  async createOrg(name) {
    const o = { id: uid(), name: name.trim() }
    db().orgs.push(o); mem.settings[o.id] = { ...DEFAULT_SETTINGS }; commit(); return later(o)
  },
  async renameOrg(id, name) { db().orgs.find((o) => o.id === id).name = name; commit() },

  async listNetworks() { return later(db().networks.filter((n) => n.org_id === needOrg()).sort((a, b) => a.name.localeCompare(b.name))) },
  async getAnswers(recordId) { return later(db().answers[recordId] || {}) },
  async saveAnswers(recordId, answers) {
    const cur = { ...(db().answers[recordId] || {}) }
    for (const [k, v] of Object.entries(answers)) { if (isAnswered(v)) cur[k] = v; else delete cur[k] }
    mem.answers[recordId] = cur; commit()
  },
  async saveNetwork(n) {
    const row = { name: n.name.trim(), services: n.services || [], target_areas: cleanAreas(n.target_areas),
      fields: (n.fields || network(n.id)?.fields || []).map((f) => ({ ...f, id: String(f.id || '').startsWith('new-') || !f.id ? uid() : f.id, label: f.label.trim() })) }
    const clash = db().networks.find((x) => x.org_id === needOrg() && x.name.toLowerCase() === row.name.toLowerCase() && x.id !== n.id)
    if (clash) throw new Error('There is already a network with that name.')
    if (n.id) { const x = db().networks.find((y) => y.id === n.id); Object.assign(x, row); commit(); return later(x) }
    const x = { id: uid(), org_id: needOrg(), ...row }
    db().networks.push(x); commit(); return later(x)
  },
  async deleteNetwork(id) {
    mem.networks = db().networks.filter((n) => n.id !== id)
    for (const r of mem.records) r.networks = (r.networks || []).filter((l) => l.network_id !== id)
    commit()
  },

  async listRecords({ search = '', status = '', district = '', networkId = '', draft = false, source = '' } = {}) {
    const s = search.trim().toLowerCase()
    return later(orgRecords()
      .filter((r) => !draft || isDraft(r))
      .filter((r) => !source || r.source === source)
      .filter((r) => (!status || r.status === status) && (!district || [r.district, ...(r.areas || [])].some((c) => (isPostcodeArea(district) ? coversTarget(c, district) : c === district))))
      .filter((r) => !networkId || (r.networks || []).some((l) => l.network_id === networkId))
      .filter((r) => !s || ['business_name', 'contact_name', 'phone', 'email', 'postcode'].some((f) => (r[f] || '').toLowerCase().includes(s)))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at)))
  },
  async listForAreas() { return later(orgRecords()) },
  async getRecord(id) {
    const r = db().records.find((x) => x.id === id && x.org_id === needOrg())
    if (!r) throw new Error('Record not found')
    return later(r)
  },
  async findDuplicates(name, exceptId) {
    const n = (name || '').trim().toLowerCase()
    if (n.length < 3) return []
    return later(orgRecords().filter((r) => r.id !== exceptId && r.business_name.toLowerCase() === n).slice(0, 5))
  },
  async createRecord(rec) {
    const now = new Date().toISOString()
    const r = { id: uid(), org_id: needOrg(), status: 'new', tps_checked: false, on_tps: false, consent: false, call_count: 0,
      last_called_at: null, next_call_at: null, areas: [], created_at: now, updated_at: now, ...pick(rec), source: rec.source || 'manual', networks: rec.networks || [] }
    r.district = districtOf(r.postcode)
    db().records.push(r); commit(); return later(r)
  },
  async updateRecord(id, patch) {
    const r = db().records.find((x) => x.id === id)
    Object.assign(r, pick(patch), { updated_at: new Date().toISOString() })
    if (patch.networks) r.networks = patch.networks
    r.district = districtOf(r.postcode); commit(); return later(r)
  },
  async deleteRecord(id) {
    mem.records = db().records.filter((r) => r.id !== id)
    mem.calls = mem.calls.filter((c) => c.record_id !== id); commit()
  },
  async importRecords(rows, networkId) {
    for (const r of rows) await local.createRecord({ ...r, source: 'csv_import', networks: networkId ? [{ network_id: networkId, services: r.services || [] }] : [] })
    return rows.length
  },

  async aiSearch(params) { return aiSearchRequest(params) },
  async existingKeys() { return keysOf(orgRecords()) },
  async addRecords(rows) {
    for (const r of rows) await local.createRecord({ ...r, source: 'ai_add' })
    return rows.length
  },

  async listCalls(recordId) {
    return later(db().calls.filter((c) => c.record_id === recordId).sort((a, b) => b.created_at.localeCompare(a.created_at)))
  },
  async recentCalls(limit = 20) {
    const byId = Object.fromEntries(orgRecords().map((r) => [r.id, r]))
    return later(db().calls.filter((c) => c.org_id === needOrg()).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit)
      .map((c) => ({ ...c, business_name: byId[c.record_id]?.business_name, contact_name: byId[c.record_id]?.contact_name })))
  },
  async logCall({ record_id, outcome, notes, callback_at }) {
    const at = new Date().toISOString()
    db().calls.push({ id: uid(), org_id: needOrg(), record_id, outcome, notes: notes || null, callback_at: callback_at || null, created_at: at })
    const i = mem.records.findIndex((r) => r.id === record_id)
    mem.records[i] = { ...applyOutcome(mem.records[i], outcome, callback_at, at), updated_at: at }
    commit(); return later(mem.records[i])
  },
  async queue(skip = []) {
    const now = new Date().toISOString()
    return later(sortQueue(orgRecords().filter((r) => QUEUE_STATUSES.includes(r.status) && !r.on_tps &&
      (!r.next_call_at || r.next_call_at <= now))).filter((r) => !skip.includes(r.id)))
  },
  async stats() {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const today = db().calls.filter((c) => c.org_id === needOrg() && c.created_at >= start.toISOString())
    return later(summarise(orgRecords(), today, db().networks.filter((n) => n.org_id === needOrg())))
  },
  async listFeatures() { return later([...(db().features || [])].sort((a, b) => b.created_at.localeCompare(a.created_at))) },
  async addFeature(f) {
    const x = { id: uid(), org_id: needOrg(), title: f.title, details: f.details, status: 'new', created_at: new Date().toISOString() }
    ;(db().features ||= []).push(x); commit(); return later(x)
  },
  async updateFeature(id, patch) { Object.assign(db().features.find((x) => x.id === id), patch); commit() },
  async deleteFeature(id) { mem.features = db().features.filter((x) => x.id !== id); commit() },
  async listFeedback() { return later(Object.entries(db().feedback || {}).map(([feature_id, v]) => ({ feature_id, ...v }))) },
  async saveFeedback(feature_id, v) { (db().feedback ||= {})[feature_id] = v; commit() },

  // Notifications need the live site, so demo mode only remembers the choices.
  async getNotify() { return later({ prefs: { ...NOTIFY_DEFAULTS, ...db().notify }, devices: [], recent: [] }) },
  async saveNotifyPrefs(prefs) { db().notify = structuredClone(prefs); commit() },
  async getSettings() { return later(db().settings[needOrg()] || DEFAULT_SETTINGS) },
  async saveSettings(s) { mem.settings[needOrg()] = { ...s }; commit() },
}

// ---------------------------------------------------------------- shared
// AI Add record: the search runs in the /api/ai-search serverless function (keys stay on the server).
async function aiSearchRequest(params, token) {
  let r
  try {
    r = await fetch('/api/ai-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(params),
    })
  } catch { throw new Error('Couldn\'t reach the search service. Check your connection and try again.') }
  const j = await r.json().catch(() => null)
  if (!j) throw new Error(r.status === 404 ? 'AI search runs on the live site (Vercel). It isn\'t available on the local dev server.' : 'Search failed. Try again.')
  if (!r.ok) throw new Error(j.error || 'Search failed. Try again.')
  return j
}

// Normalised business names and phone numbers already in this organisation, for duplicate checks.
export const normName = (s) => (s || '').toLowerCase().replace(/&/g, 'and').replace(/\b(ltd|limited|llp|plc|the)\b/g, '').replace(/[^a-z0-9]/g, '')
export const normPhone = (s) => { const d = (s || '').replace(/\D/g, ''); return d.startsWith('44') ? `0${d.slice(2)}` : d }
function keysOf(rows) {
  return { names: new Set(rows.map((r) => normName(r.business_name)).filter(Boolean)), phones: new Set(rows.map((r) => normPhone(r.phone)).filter((p) => p.length >= 9)) }
}

// Due callbacks first (oldest due first), then new records (oldest first), then the rest.
function sortQueue(rows) {
  const rank = (r) => (r.next_call_at ? 0 : r.status === 'new' ? 1 : 2)
  return [...rows].sort((a, b) => rank(a) - rank(b) ||
    (a.next_call_at || '').localeCompare(b.next_call_at || '') ||
    a.created_at.localeCompare(b.created_at))
}

// Network completion: of a network's target districts, how many have at least one
// joined business in that network covering them (its areas, or else its own district).
// Targets can be districts (PO19) or whole postcode areas (PO); see coversTarget.
export function networkCompletion(network, records) {
  const members = records.filter((r) => (r.networks || []).some((l) => l.network_id === network.id))
  const joined = members.filter((r) => JOINED_STATUSES.includes(r.status))
  const covers = (r) => ((r.areas || []).length ? r.areas : [r.district].filter(Boolean))
  const hits = (r, a) => covers(r).some((c) => coversTarget(c, a))
  const targets = network.target_areas || []
  const areas = targets.map((a) => {
    const j = joined.filter((r) => hits(r, a)).length
    return {
      area: a,
      covered: j > 0,
      joined: j,
      inProgress: members.filter((r) => QUEUE_STATUSES.includes(r.status) && hits(r, a)).length,
    }
  })
  const done = areas.filter((a) => a.covered).length
  return {
    ...network,
    records: members.length,
    joined: joined.length,
    targets: targets.length,
    covered: done,
    pct: targets.length ? Math.round((done / targets.length) * 100) : null,
    areas,
    gaps: areas.filter((a) => !a.covered).map((a) => a.area),
  }
}

function summarise(records, todayCalls, networks = []) {
  const now = new Date()
  const nowIso = now.toISOString()
  const startToday = new Date(now); startToday.setHours(0, 0, 0, 0)
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString()
  const byStatus = {}
  const districts = {}
  for (const r of records) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1
    const d = r.district || '—'
    districts[d] ||= { district: d, total: 0, joined: 0, interested: 0, active: 0 }
    districts[d].total++
    if (JOINED_STATUSES.includes(r.status)) districts[d].joined++
    if (r.status === 'interested') districts[d].interested++
    if (QUEUE_STATUSES.includes(r.status)) districts[d].active++
  }
  const queue = sortQueue(records.filter((r) => QUEUE_STATUSES.includes(r.status) && !r.on_tps && (!r.next_call_at || r.next_call_at <= nowIso)))
  const stalled = records.filter((r) => QUEUE_STATUSES.includes(r.status) && r.status !== 'new' && r.updated_at < weekAgo).length
  const missed = records.filter((r) => r.status === 'callback' && r.next_call_at && r.next_call_at < startToday.toISOString()).length
  const outcomes = {}
  for (const c of todayCalls) outcomes[c.outcome] = (outcomes[c.outcome] || 0) + 1
  const nets = networks.map((n) => networkCompletion(n, records))
  return {
    total: records.length,
    byStatus,
    due: queue.length,
    queuePreview: queue.slice(0, 8),
    stalled,
    missed,
    callsToday: todayCalls.length,
    outcomesToday: outcomes,
    districts: Object.values(districts).sort((a, b) => b.total - a.total),
    networks: nets,
    unassigned: records.filter((r) => !(r.networks || []).length).length,
    drafts: records.filter(isDraft).length,
    readyToHandOff: byStatus.verified || 0,
  }
}

const impl = DEMO ? local : remote
export const api = { ...impl, setOrg(id) { ORG = id }, get org() { return ORG } }
