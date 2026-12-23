export const STATUSES = [
  { id: 'new', label: 'New' },
  { id: 'callback', label: 'Callback' },
  { id: 'interested', label: 'Interested' },
  { id: 'joined', label: 'Joined' },
  { id: 'verified', label: 'Verified' },
  { id: 'not_interested', label: 'Not interested' },
  { id: 'do_not_call', label: 'Do not call' },
]

// How a record was added. Set once when it's created; editing doesn't change it.
export const SOURCES = [
  { id: 'manual', label: 'Manually' },
  { id: 'ai_add', label: 'AI Add record' },
  { id: 'csv_import', label: 'CSV import' },
  { id: 'chrome_extension', label: 'Via extension' },
]
export const SOURCE_LABEL = Object.fromEntries(SOURCES.map((s) => [s.id, s.label]))

export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label]))

// Outcomes shown on the call screen, in the order people reach for them.
export const OUTCOMES = [
  { id: 'no_answer', label: 'No answer', key: '1' },
  { id: 'voicemail', label: 'Voicemail', key: '2' },
  { id: 'callback', label: 'Call back', key: '3', needsTime: true },
  { id: 'interested', label: 'Interested', key: '4' },
  { id: 'joined', label: 'Joined', key: '5' },
  { id: 'not_interested', label: 'Not interested', key: '6' },
  { id: 'wrong_number', label: 'Wrong number', key: '7' },
  { id: 'do_not_call', label: 'Do not call', key: '8', danger: true },
]

export const OUTCOME_LABEL = Object.fromEntries(OUTCOMES.map((o) => [o.id, o.label]))

// Joined and verified both count towards network completion.
export const JOINED_STATUSES = ['joined', 'verified']

export const FIELD_TYPES = [
  { id: 'text', label: 'Text' },
  { id: 'yes_no', label: 'Yes / No' },
  { id: 'number', label: 'Number' },
  { id: 'date', label: 'Date' },
  { id: 'choice', label: 'Choice' },
  { id: 'company_list', label: 'Company list' },
]

// Core fields: a record missing any of these is a Draft.
export const CORE_FIELDS = [['contact_name', 'Contact name'], ['phone', 'Phone number'], ['email', 'Email']]
export const isDraft = (r) => CORE_FIELDS.some(([k]) => !(r[k] || '').trim())
export const missingCore = (r) => CORE_FIELDS.filter(([k]) => !(r[k] || '').trim()).map(([, l]) => l)

export const isAnswered = (v) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)

// The network fields that apply to a record (from the networks it's in), in order.
export function fieldsForRecord(record, networks) {
  const ids = (record.networks || []).map((l) => l.network_id)
  return networks.filter((n) => ids.includes(n.id))
    .flatMap((n) => (n.fields || []).map((f) => ({ ...f, network: n.name })))
}

// How far a record is towards Verified.
export function verification(record, networks, answers) {
  const fields = fieldsForRecord(record, networks)
  const required = fields.filter((f) => f.required_to_verify)
  const openRequired = required.filter((f) => !isAnswered(answers[f.id]))
  const draft = isDraft(record)
  return { fields, required, openRequired, draft, ready: !draft && openRequired.length === 0 }
}

// Statuses that belong in the call queue.
export const QUEUE_STATUSES = ['new', 'callback', 'interested']

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const DEFAULT_SETTINGS = {
  call_window_start: '09:00',
  call_window_end: '20:00',
  call_days: [1, 2, 3, 4, 5, 6],
  require_tps_check: true,
}

// The outcome → record changes. Mirrors public.apply_call() in the SQL migration.
export function applyOutcome(record, outcome, callbackAt, at) {
  const r = { ...record, last_called_at: at, call_count: (record.call_count || 0) + 1 }
  const dayLater = new Date(new Date(at).getTime() + 86400000).toISOString()
  switch (outcome) {
    case 'callback': r.status = 'callback'; r.next_call_at = callbackAt; break
    case 'no_answer':
    case 'voicemail':
      if (r.status === 'new') r.status = 'callback'
      r.next_call_at = callbackAt || dayLater; break
    case 'interested': r.status = 'interested'; r.next_call_at = callbackAt || record.next_call_at || null; break
    case 'joined': r.status = record.status === 'verified' ? 'verified' : 'joined'; r.next_call_at = null; break
    case 'not_interested':
    case 'wrong_number': r.status = 'not_interested'; r.next_call_at = null; break
    case 'do_not_call': r.status = 'do_not_call'; r.next_call_at = null; break
  }
  return r
}

export function districtOf(postcode) {
  return (postcode || '').trim().split(/\s+/)[0].toUpperCase()
}

// Suggested starter services for common networks. Each network keeps its own list.
export const STARTER_SERVICES = {
  plumbing: ['Repairs', 'Leaks', 'Bathrooms', 'Emergency call-outs', 'Drain unblocking', 'Taps and toilets'],
  heating: ['Boiler servicing', 'Boiler installs', 'Breakdowns', 'Radiators', 'Gas safety certificates'],
  gas: ['Boiler servicing', 'Gas safety certificates', 'Cooker installs', 'Gas leaks'],
  electrical: ['Fault finding', 'Rewires', 'EV chargers', 'Consumer units', 'EICR testing', 'Lighting'],
  locksmith: ['Lockouts', 'Lock changes', 'uPVC door repairs', 'Safe opening'],
  roofing: ['Roof repairs', 'Guttering', 'Flat roofs', 'Chimneys'],
  drainage: ['Blocked drains', 'CCTV surveys', 'Drain repairs'],
  glazing: ['Window repairs', 'Boarding up', 'Glass replacement', 'Misted units'],
  handyman: ['Odd jobs', 'Flat-pack assembly', 'Shelving', 'Door hanging'],
  'pest control': ['Rats and mice', 'Wasps', 'Bed bugs', 'Birds'],
  appliance: ['Washing machines', 'Ovens', 'Fridges', 'Dishwashers'],
}

export function starterServices(name) {
  const n = (name || '').toLowerCase()
  const k = Object.keys(STARTER_SERVICES).find((key) => n.includes(key))
  return k ? STARTER_SERVICES[k] : []
}

// All 121 UK postcode areas (the letters before the district number, e.g. PO in PO19).
// Crown Dependencies (GY, JE, IM) aren't included.
export const UK_POSTCODE_AREAS = [
  'AB', 'AL', 'B', 'BA', 'BB', 'BD', 'BH', 'BL', 'BN', 'BR', 'BS', 'BT', 'CA', 'CB', 'CF', 'CH', 'CM', 'CO', 'CR', 'CT',
  'CV', 'CW', 'DA', 'DD', 'DE', 'DG', 'DH', 'DL', 'DN', 'DT', 'DY', 'E', 'EC', 'EH', 'EN', 'EX', 'FK', 'FY', 'G', 'GL',
  'GU', 'HA', 'HD', 'HG', 'HP', 'HR', 'HS', 'HU', 'HX', 'IG', 'IP', 'IV', 'KA', 'KT', 'KW', 'KY', 'L', 'LA', 'LD', 'LE',
  'LL', 'LN', 'LS', 'LU', 'M', 'ME', 'MK', 'ML', 'N', 'NE', 'NG', 'NN', 'NP', 'NR', 'NW', 'OL', 'OX', 'PA', 'PE', 'PH',
  'PL', 'PO', 'PR', 'RG', 'RH', 'RM', 'S', 'SA', 'SE', 'SG', 'SK', 'SL', 'SM', 'SN', 'SO', 'SP', 'SR', 'SS', 'ST', 'SW',
  'SY', 'TA', 'TD', 'TF', 'TN', 'TQ', 'TR', 'TS', 'TW', 'UB', 'W', 'WA', 'WC', 'WD', 'WF', 'WN', 'WR', 'WS', 'WV', 'YO',
  'ZE',
]

// The main town or part of the country for each postcode area.
export const AREA_NAMES = {
  AB: 'Aberdeen', AL: 'St Albans', B: 'Birmingham', BA: 'Bath', BB: 'Blackburn', BD: 'Bradford', BH: 'Bournemouth',
  BL: 'Bolton', BN: 'Brighton', BR: 'Bromley', BS: 'Bristol', BT: 'Belfast', CA: 'Carlisle', CB: 'Cambridge',
  CF: 'Cardiff', CH: 'Chester', CM: 'Chelmsford', CO: 'Colchester', CR: 'Croydon', CT: 'Canterbury', CV: 'Coventry',
  CW: 'Crewe', DA: 'Dartford', DD: 'Dundee', DE: 'Derby', DG: 'Dumfries', DH: 'Durham', DL: 'Darlington',
  DN: 'Doncaster', DT: 'Dorchester', DY: 'Dudley', E: 'East London', EC: 'Central London (EC)', EH: 'Edinburgh',
  EN: 'Enfield', EX: 'Exeter', FK: 'Falkirk', FY: 'Blackpool', G: 'Glasgow', GL: 'Gloucester', GU: 'Guildford',
  HA: 'Harrow', HD: 'Huddersfield', HG: 'Harrogate', HP: 'Hemel Hempstead', HR: 'Hereford', HS: 'Outer Hebrides',
  HU: 'Hull', HX: 'Halifax', IG: 'Ilford', IP: 'Ipswich', IV: 'Inverness', KA: 'Kilmarnock',
  KT: 'Kingston upon Thames', KW: 'Kirkwall', KY: 'Kirkcaldy', L: 'Liverpool', LA: 'Lancaster',
  LD: 'Llandrindod Wells', LE: 'Leicester', LL: 'Llandudno', LN: 'Lincoln', LS: 'Leeds', LU: 'Luton', M: 'Manchester',
  ME: 'Medway', MK: 'Milton Keynes', ML: 'Motherwell', N: 'North London', NE: 'Newcastle upon Tyne', NG: 'Nottingham',
  NN: 'Northampton', NP: 'Newport', NR: 'Norwich', NW: 'North West London', OL: 'Oldham', OX: 'Oxford', PA: 'Paisley',
  PE: 'Peterborough', PH: 'Perth', PL: 'Plymouth', PO: 'Portsmouth', PR: 'Preston', RG: 'Reading', RH: 'Redhill',
  RM: 'Romford', S: 'Sheffield', SA: 'Swansea', SE: 'South East London', SG: 'Stevenage', SK: 'Stockport',
  SL: 'Slough', SM: 'Sutton', SN: 'Swindon', SO: 'Southampton', SP: 'Salisbury', SR: 'Sunderland',
  SS: 'Southend-on-Sea', ST: 'Stoke-on-Trent', SW: 'South West London', SY: 'Shrewsbury', TA: 'Taunton',
  TD: 'Galashiels', TF: 'Telford', TN: 'Tonbridge', TQ: 'Torquay', TR: 'Truro', TS: 'Teesside', TW: 'Twickenham',
  UB: 'Uxbridge', W: 'West London', WA: 'Warrington', WC: 'Central London (WC)', WD: 'Watford', WF: 'Wakefield',
  WN: 'Wigan', WR: 'Worcester', WS: 'Walsall', WV: 'Wolverhampton', YO: 'York', ZE: 'Shetland',
}

// Words that mean "every UK postcode area" when typed into target districts.
export const NATIONAL_WORDS = ['NATIONAL', 'ALL', 'UK', 'NATIONWIDE']

// A postcode area is letters only (PO); a district has a number (PO19).
export const isPostcodeArea = (code) => /^[A-Z]{1,2}$/.test(code || '')
export const areaOf = (code) => ((code || '').toUpperCase().match(/^[A-Z]{1,2}/) || [''])[0]

// Does a record's coverage code (district or area) cover a target (district or area)?
// PO covers PO19 and PO19 counts towards PO.
export function coversTarget(code, target) {
  if (!code || !target) return false
  if (code === target) return true
  if (isPostcodeArea(target)) return areaOf(code) === target
  if (isPostcodeArea(code)) return areaOf(target) === code
  return false
}

// Swap "National" / "All" for every UK postcode area, keeping anything else typed.
export function expandTargets(list) {
  const upper = list.map((x) => x.toUpperCase())
  if (!upper.some((x) => NATIONAL_WORDS.includes(x))) return list
  const rest = list.filter((x) => !NATIONAL_WORDS.includes(x.toUpperCase()) && x.toUpperCase() !== 'DISTRICTS')
  return [...new Set([...rest, ...UK_POSTCODE_AREAS])]
}

export const isNational = (list) => UK_POSTCODE_AREAS.every((a) => (list || []).includes(a))

// The postcode area of a district or area code (PO19 → PO), or '' if it isn't shaped like one.
// Stricter than areaOf, so text typed into a postcode box ("None") isn't counted as an area.
export const strictAreaOf = (code) => ((code || '').trim().toUpperCase().match(/^([A-Z]{1,2})(?=\d|$)/) || ['', ''])[1]

// Every district code an area could contain (PO → PO, PO0 … PO99, and PO1A … PO9Z for places like SW1A).
// Lets the database find records covering any district in an area.
export function districtsIn(area) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
  const lettered = ['E', 'EC', 'N', 'NW', 'SE', 'SW', 'W', 'WC'].includes(area)
    ? [1, 2, 3, 4].flatMap((n) => letters.map((l) => `${area}${n}${l}`)) : []
  return [area, ...Array.from({ length: 100 }, (_, i) => `${area}${i}`), ...lettered]
}

// Where an area has got to, from its record counts by status.
export const AREA_STATES = [
  { id: 'empty', label: 'No records', hint: 'nobody found yet' },
  { id: 'used_up', label: 'None left to call', hint: 'everyone is Not interested or Do not call' },
  { id: 'only_new', label: 'Only New', hint: 'records added, nobody moved on yet' },
  { id: 'progress', label: 'In progress', hint: 'some Callback or Interested, nobody joined' },
  { id: 'covered', label: 'Covered', hint: 'at least one Joined or Verified' },
]
export function areaState(c) {
  if (!c.total) return 'empty'
  if (c.joined || c.verified) return 'covered'
  if (c.callback || c.interested) return 'progress'
  if (!c.new) return 'used_up'
  return c.new === c.total ? 'only_new' : 'progress'
}

// Least active first: fewest calls, then fewest records moved on from New, then fewest records.
export const byActivity = (a, b) => a.calls - b.calls || (a.total - a.new) - (b.total - b.new) || a.total - b.total

// Counts records by postcode area and status. A record counts in the area it's based in and in
// every area it covers, the same rule the records list uses for its area filter.
export function areaBreakdown(records, networkId = '') {
  const blank = () => ({ total: 0, calls: 0, ...Object.fromEntries(STATUSES.map((s) => [s.id, 0])) })
  const add = (c, r) => { c.total++; c[r.status]++; c.calls += r.call_count || 0 }
  const areas = Object.fromEntries(UK_POSTCODE_AREAS.map((a) => [a, blank()]))
  const all = blank()
  const unplaced = blank()
  for (const r of records) {
    if (networkId && !(r.networks || []).some((l) => l.network_id === networkId)) continue
    add(all, r)
    const codes = new Set([r.district, ...(r.areas || [])].map(strictAreaOf).filter((a) => areas[a]))
    if (!codes.size) add(unplaced, r)
    for (const a of codes) add(areas[a], r)
  }
  const rows = UK_POSTCODE_AREAS.map((area) => ({ area, name: AREA_NAMES[area], ...areas[area], state: areaState(areas[area]) }))
  return { rows, all, unplaced }
}
