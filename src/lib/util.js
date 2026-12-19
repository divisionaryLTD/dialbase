import { DAYS } from './constants.js'

// ---------- compliance ----------
// Returns a list of checks for calling this record now. Each: { id, ok, label, detail }.
export function complianceChecks(record, settings, now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes()
  const toMins = (t) => { const [h, m] = (t || '00:00').split(':').map(Number); return h * 60 + m }
  const inDay = settings.call_days.includes(now.getDay())
  const inHours = mins >= toMins(settings.call_window_start) && mins < toMins(settings.call_window_end)
  const days = settings.call_days.slice().sort().map((d) => DAYS[d]).join(', ')
  return [
    {
      id: 'window', ok: inDay && inHours, label: 'Within your call window',
      detail: `${settings.call_window_start}–${settings.call_window_end}, ${days}`,
    },
    {
      id: 'tps', ok: !settings.require_tps_check || (record.tps_checked && !record.on_tps),
      label: record.on_tps ? 'Number is on TPS/CTPS' : record.tps_checked ? 'Checked against TPS/CTPS' : 'Not checked against TPS/CTPS yet',
      detail: record.on_tps ? 'Do not call.' : record.tps_checked ? 'Checked.' : 'Check the number before calling.',
    },
    { id: 'phone', ok: !!(record.phone || '').trim(), label: 'Has a phone number', detail: record.phone || 'Add one first.' },
    { id: 'dnc', ok: record.status !== 'do_not_call', label: 'Not marked do-not-call', detail: '' },
  ]
}

export function telHref(phone) {
  let p = (phone || '').replace(/[^\d+]/g, '')
  return p ? `tel:${p}` : undefined
}

// ---------- dates ----------
export function fmtDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (sameDay) return `Today ${time}`
  const yest = new Date(today); yest.setDate(today.getDate() - 1)
  if (d.toDateString() === yest.toDateString()) return `Yesterday ${time}`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' }) + ` ${time}`
}

// <input type="datetime-local"> value ⇄ ISO
export function toLocalInput(iso) {
  const d = iso ? new Date(iso) : new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null)

export function tomorrowAt(hour = 10) {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(hour, 0, 0, 0); return d.toISOString()
}

// ---------- CSV ----------
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false
  text = text.replace(/^\uFEFF/, '')
  const first = text.split(/\r?\n/, 1)[0]
  const delim = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((x) => x.trim())) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim())) rows.push(row)
  return rows
}

const HEADER_GUESS = {
  business_name: ['business', 'company', 'business name', 'company name', 'name of business', 'trading name', 'organisation', 'organization'],
  contact_name: ['contact', 'contact name', 'name', 'full name', 'owner', 'first name'],
  phone: ['phone', 'telephone', 'tel', 'mobile', 'phone number', 'number', 'landline'],
  email: ['email', 'e-mail', 'email address'],
  services: ['service', 'services', 'trade', 'category', 'categories', 'type'],
  areas: ['areas', 'areas covered', 'coverage', 'districts', 'postcodes covered'],
  postcode: ['postcode', 'post code', 'zip', 'postal code'],
  notes: ['notes', 'note', 'comments'],
}

export const IMPORT_FIELDS = [
  ['business_name', 'Business name'], ['contact_name', 'Contact name'], ['phone', 'Phone'],
  ['email', 'Email'], ['postcode', 'Business postcode'], ['services', 'Services (for the network below)'], ['areas', 'Areas covered'], ['notes', 'Notes'],
]

export function guessMapping(headers) {
  const norm = headers.map((h) => h.trim().toLowerCase())
  const map = {}
  for (const [field, names] of Object.entries(HEADER_GUESS)) {
    const i = norm.findIndex((h, idx) => names.includes(h) && !Object.values(map).includes(idx))
    if (i >= 0) map[field] = i
  }
  return map
}
