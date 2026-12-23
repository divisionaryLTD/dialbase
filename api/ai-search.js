// AI Add record: finds businesses on Google and turns them into Dialbase records.
//
// POST /api/ai-search
//   { query: "plumbers", location: "Chichester", networks: [{ id, name, services }],
//     area?: "PO" (the postcode area being searched, when it's known), networkId?: "…", lookupWebsites?: true, pageToken?: "…" }
// → { results: [record suggestions], nextPageToken, ai: true|false }
//
// Uses Google Places API (Text Search) for the businesses, reads each business's
// own website for an email and contact name, then (if ANTHROPIC_API_KEY is set)
// asks Claude to match each one to your networks, services and areas covered.
//
// Environment variables (Vercel → Settings → Environment Variables):
//   GOOGLE_PLACES_API_KEY  required. Google Cloud key with "Places API (New)" enabled.
//   ANTHROPIC_API_KEY      optional. Turns on the AI matching and contact-name step.
//   ANTHROPIC_MODEL        optional. Defaults to claude-haiku-5-5.
//   VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY  when set, only signed-in users can search.
import { createClient } from '@supabase/supabase-js'
import { AREA_NAMES, UK_POSTCODE_AREAS, strictAreaOf } from '../src/lib/constants.js'

export const config = { maxDuration: 60 }

const PLACES_URL = 'https://places.googleapis.com/v1/places:searchText'
const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.addressComponents',
  'places.nationalPhoneNumber', 'places.internationalPhoneNumber', 'places.websiteUri',
  'places.googleMapsUri', 'places.businessStatus', 'places.primaryTypeDisplayName', 'places.types',
  'nextPageToken',
].join(',')
const UA = 'Mozilla/5.0 (compatible; DialbaseBot/1.0; +https://dialbase.com)'
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const BAD_EMAIL = /\.(png|jpe?g|gif|svg|webp)$|example\.|sentry|wixpress|godaddy|domain\.com|yourdomain|email\.com$/i
// Favour the UK (Great Britain and Northern Ireland, with Shetland). This is a bias, not a hard limit, because
// mobile businesses have no location on Google and a limit could drop them. isUK() removes anything abroad.
const UK_BOX = { rectangle: { low: { latitude: 49.8, longitude: -8.7 }, high: { latitude: 60.9, longitude: 1.8 } } }
const isUK = (p) => (p.formattedAddress ? ukAddress(p.formattedAddress) : !p.internationalPhoneNumber || p.internationalPhoneNumber.startsWith('+44'))
const ukAddress = (addr) => /(,\s*(UK|United Kingdom)\s*$)|\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i.test(addr)
const POSTCODE_RE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' })

  // Only signed-in Dialbase users can spend the Google and AI credits.
  const sbUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const sbKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  if (sbUrl && sbKey) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    if (!token) return res.status(401).json({ error: 'Sign in first.' })
    const { data, error } = await createClient(sbUrl, sbKey).auth.getUser(token)
    if (error || !data?.user) return res.status(401).json({ error: 'Your session has expired. Sign in again.' })
  }

  const googleKey = process.env.GOOGLE_PLACES_API_KEY
  if (!googleKey) {
    return res.status(501).json({ error: 'AI Add record isn\'t set up yet: add GOOGLE_PLACES_API_KEY in Vercel (see README).' })
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  const query = String(body.query || '').trim().slice(0, 200)
  const location = String(body.location || '').trim().slice(0, 100)
  const area = UK_POSTCODE_AREAS.includes(body.area) ? body.area : areaFor(location)
  const networks = Array.isArray(body.networks) ? body.networks.slice(0, 50) : []
  if (!query && !body.pageToken) return res.status(400).json({ error: 'Say what kind of business to look for.' })

  try {
    // 1. Google
    const g = await fetch(PLACES_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': googleKey, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({
        textQuery: `${query}${location ? ` in ${location}` : ''}, UK`,
        regionCode: 'GB', languageCode: 'en-GB', pageSize: 20,
        locationBias: UK_BOX,
        // Mobile businesses with no shopfront, like most repairers. Google leaves them out unless asked.
        includePureServiceAreaBusinesses: true,
        ...(body.pageToken ? { pageToken: body.pageToken } : {}),
      }),
    })
    const gj = await g.json()
    if (!g.ok) return res.status(502).json({ error: `Google search failed: ${gj.error?.message || g.statusText}` })

    let results = (gj.places || [])
      .filter((p) => p.businessStatus !== 'CLOSED_PERMANENTLY' && isUK(p))
      .map((p) => fromPlace(p, area))

    // 2. Each business's own website: email, possible contact name, text for the AI.
    if (body.lookupWebsites !== false) {
      const sites = await Promise.all(results.map((r) => (r.website ? readSite(r.website) : null)))
      results = results.map((r, i) => ({ ...r, _site: sites[i], email: sites[i]?.emails?.[0] || null }))
    }

    // 3. AI matching to networks, services, areas and contact name.
    let ai = false
    if (process.env.ANTHROPIC_API_KEY && results.length) {
      try {
        const m = await aiMatch(results, networks, { query, location, networkId: body.networkId })
        results = results.map((r, i) => ({ ...r, ...m[i] }))
        ai = true
      } catch (e) {
        console.error('AI step failed, returning Google results only:', e.message)
      }
    }
    if (!ai) results = results.map((r) => fallbackMatch(r, networks, body.networkId, query))

    results = results.map(({ _site, ...r }) => r)
    return res.status(200).json({ results, nextPageToken: gj.nextPageToken || null, ai })
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: `Search failed: ${e.message}` })
  }
}

// The postcode area for what was typed in "Where?": a postcode or district (TS12 → TS), or an area's main town (Aberdeen → AB).
function areaFor(location) {
  const t = location.trim().toLowerCase()
  const code = strictAreaOf(t)
  return UK_POSTCODE_AREAS.includes(code) ? code : UK_POSTCODE_AREAS.find((a) => AREA_NAMES[a].toLowerCase() === t) || ''
}

function fromPlace(p, searchedArea) {
  const comp = (type) => (p.addressComponents || []).find((c) => (c.types || []).includes(type))
  let postcode = comp('postal_code')?.longText || (p.formattedAddress?.match(POSTCODE_RE) || [])[0] || null
  if (postcode) postcode = postcode.toUpperCase().replace(POSTCODE_RE, '$1 $2')
  return {
    place_id: p.id,
    business_name: p.displayName?.text || '',
    phone: p.nationalPhoneNumber || p.internationalPhoneNumber || null,
    address: p.formattedAddress || null,
    postcode,
    district: postcode ? postcode.split(' ')[0] : null,
    town: comp('postal_town')?.longText || comp('locality')?.longText || null,
    website: p.websiteUri || null,
    maps_url: p.googleMapsUri || null,
    category: p.primaryTypeDisplayName?.text || null,
    contact_name: null,
    email: null,
    network_ids: [],
    services: {},
    // No address means it travels to customers, so it counts in the area that was searched.
    areas: postcode ? [postcode.split(' ')[0]] : !p.formattedAddress && searchedArea ? [searchedArea] : [],
    relevant: true,
  }
}

// Fetch the homepage (and a contact page if it links one) with a short timeout.
async function readSite(url) {
  const get = async (u) => {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 5000)
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: ctrl.signal })
      if (!r.ok || !(r.headers.get('content-type') || '').includes('html')) return ''
      return (await r.text()).slice(0, 400000)
    } catch { return '' } finally { clearTimeout(t) }
  }
  const home = await get(url)
  if (!home) return null
  let html = home
  const contact = home.match(/href=["']([^"'#]*contact[^"'#]*)["']/i)?.[1]
  if (contact) {
    try { html += await get(new URL(contact, url).href) } catch { /* bad link */ }
  }
  const mailto = [...html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((m) => decodeURIComponent(m[1]))
  const text = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
  const host = new URL(url).hostname.replace(/^www\./, '')
  const emails = [...new Set([...mailto, ...(text.match(EMAIL_RE) || [])].map((e) => e.trim().toLowerCase()))]
    .filter((e) => !BAD_EMAIL.test(e))
    // Prefer emails on the business's own domain.
    .sort((a, b) => Number(b.endsWith(host)) - Number(a.endsWith(host)))
  return { emails: emails.slice(0, 5), text: text.slice(0, 2500) }
}

async function aiMatch(results, networks, { query, location, networkId }) {
  const items = results.map((r, i) => ({
    i, name: r.business_name, category: r.category, address: r.address, emails_found: r._site?.emails || [],
    website_text: r._site?.text?.slice(0, 1500) || '',
  }))
  const prompt = `You are filling in records for Dialbase, a CRM for building networks of UK service businesses.
The user searched Google for: "${query}"${location ? ` in "${location}"` : ''}.
${networkId ? `They want these added to network id ${networkId} where it fits.` : ''}

Networks (id, name, services):
${JSON.stringify(networks.map((n) => ({ id: n.id, name: n.name, services: n.services || [] })))}

Businesses found:
${JSON.stringify(items)}

For each business return:
- "relevant": false if it clearly isn't the kind of business searched for (e.g. a supplier, shop or directory), else true
- "network_ids": ids of networks it belongs in (only from the list above)
- "services": object of network id -> services it offers, using ONLY that network's service names
- "contact_name": the owner's or main contact's full name ONLY if the website text plainly states it, else null. Never guess.
- "email": the best general business email from emails_found, or null. Never invent one.
- "areas": UK postcode districts (like PO19) or areas (like PO) the website says it covers; include its own district. If a business has no address, it travels to customers: include the postcode area (letters only) of the place searched for. [] if unknown.

Reply with only a JSON array, one object per business, in the same order, each with an "i" field.`

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 4000, messages: [{ role: 'user', content: prompt }] }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error?.message || r.statusText)
  const text = (j.content || []).map((c) => c.text || '').join('')
  const arr = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1))
  const ids = new Set(networks.map((n) => n.id))
  const svc = Object.fromEntries(networks.map((n) => [n.id, new Set(n.services || [])]))
  return results.map((res, i) => {
    const m = arr.find((x) => x.i === i) || {}
    const network_ids = (m.network_ids || []).filter((id) => ids.has(id))
    const services = Object.fromEntries(network_ids.map((id) => [id, (m.services?.[id] || []).filter((s) => svc[id].has(s))]))
    const found = res._site?.emails || []
    return {
      relevant: m.relevant !== false,
      network_ids,
      services,
      contact_name: typeof m.contact_name === 'string' && m.contact_name.trim() ? m.contact_name.trim() : null,
      email: found.includes((m.email || '').toLowerCase()) ? m.email.toLowerCase() : res.email,
      areas: [...new Set([...(res.areas || []), ...((m.areas || []).map((a) => String(a).toUpperCase().trim()).filter((a) => /^[A-Z]{1,2}(\d[A-Z\d]?)?$/.test(a)))])],
    }
  })
}

// Without an AI key: put it in the chosen network, or one whose name matches the search.
function fallbackMatch(r, networks, networkId, query) {
  const q = (query || '').toLowerCase()
  const n = networkId ? networks.find((x) => x.id === networkId)
    : q && networks.find((x) => q.includes(x.name.toLowerCase().replace(/s$/, '')) || x.name.toLowerCase().includes(q.replace(/s$/, '')))
  return n ? { ...r, network_ids: [n.id], services: { [n.id]: [] } } : r
}
