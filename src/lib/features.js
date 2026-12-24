// Everything Dialbase does today, shown in More → Features. Add an entry whenever a feature is added,
// and remove it if the feature goes. Don't change an `id`: ratings and notes are saved against it.
export const FEATURE_GROUPS = [
  { name: 'Dashboard', to: '/', features: [
    { id: 'dash-today', name: 'Today view', desc: 'Network completion, work queue, records ready to hand off, joined records and today\'s call outcomes.' },
    { id: 'dash-alerts', name: 'Alerts', desc: 'Flags missed callbacks, records with no movement in 7 days, drafts, and interested or joined records to follow up.' },
    { id: 'dash-network', name: 'Network view', desc: 'Overall completion across your networks, with the gaps in each one.' },
    { id: 'dash-pipeline', name: 'Pipeline view', desc: 'Records by status, who is interested, and the callbacks you have booked.' },
    { id: 'dash-calls', name: 'Calls view', desc: 'Today\'s call numbers and outcomes, with your most recent calls.' },
  ] },
  { name: 'Calling', to: '/call', features: [
    { id: 'call-queue', name: 'Work queue', desc: 'Lines up who to call: due callbacks first, then new records. Skip anyone, then move straight on to the next call.' },
    { id: 'call-checks', name: 'Checks before each call', desc: 'The Call button unlocks only inside your call hours and days, with a phone number, a TPS/CTPS check if you require one, and no do-not-call mark.' },
    { id: 'call-outcomes', name: 'Call outcomes and notes', desc: 'Log one of 8 outcomes with keys 1 to 8 and add notes. The record\'s status and next call update by themselves.' },
    { id: 'call-callbacks', name: 'Callbacks', desc: 'Pick when to call back. No answer and voicemail come back the next day.' },
    { id: 'call-questions', name: 'Questions on the call', desc: 'Shows each network\'s Ask on call questions beside the dialler, and saves answers as you type.' },
  ] },
  { name: 'Records', to: '/admin', features: [
    { id: 'rec-manage', name: 'Records list', desc: 'Add, edit, delete and search records. Filter by network, status, area, drafts or how they were added.' },
    { id: 'rec-page', name: 'Record page', desc: 'One place for a business\'s details, networks, services, areas covered, answers and call history.' },
    { id: 'rec-import', name: 'CSV import', desc: 'Import a spreadsheet of businesses. Columns are matched for you, and you can change them before importing.' },
    { id: 'rec-duplicates', name: 'Duplicate warnings', desc: 'Warns you when a business with the same name is already saved.' },
    { id: 'rec-verified', name: 'Draft and Verified', desc: 'Marks records missing contact details as Draft. Joined records become Verified once every required question is answered.' },
    { id: 'rec-source', name: 'Added by', desc: 'Shows how each record was added: Manually, AI Add record, CSV import or Via extension.' },
  ] },
  { name: 'Finding businesses', to: '/admin?ai=1', features: [
    { id: 'ai-search', name: 'AI Add record', desc: 'Finds businesses on Google, including mobile ones with no address, and fills in their phone, postcode and website details.' },
    { id: 'ai-match', name: 'AI matching', desc: 'Matches each business to your networks, services and the areas it covers. Needs an Anthropic key.' },
    { id: 'ai-areas', name: 'Search all areas at once', desc: 'Searches every UK postcode area, only areas with no or few records, or your own list. You can stop it and carry on.' },
  ] },
  { name: 'Networks', to: '/admin/networks', features: [
    { id: 'net-networks', name: 'Networks and services', desc: 'Group records by the type of service you\'re building coverage for, each with its own services list.' },
    { id: 'net-coverage', name: 'Coverage map', desc: 'Shows each target area as covered, in progress or a gap, with a completion percentage.' },
    { id: 'net-national', name: 'National targeting', desc: 'Target districts, whole postcode areas, or all 121 UK areas in one click.' },
    { id: 'net-fields', name: 'Your own record fields', desc: 'Add questions to a network (text, yes/no, number, date, choice or company list), and set which to ask on calls or need for Verified.' },
  ] },
  { name: 'Analytics', to: '/more/analytics', features: [
    { id: 'an-areas', name: 'Areas table', desc: 'Every UK postcode area in one table, with how many records are at each status and how many calls you\'ve made.' },
    { id: 'an-progress', name: 'Area progress bar', desc: 'What percentage of areas are Covered, In progress, Only New, None left to call or have No records.' },
    { id: 'an-rescan', name: 'Rescan areas', desc: 'Look for more businesses in one area, or in every area shown.' },
    { id: 'an-overview', name: 'Overview', desc: 'Your pipeline and today\'s calls at a glance.' },
  ] },
  { name: 'Chrome extension', features: [
    { id: 'ext-badges', name: 'Icons next to phone numbers', desc: 'Shows which numbers on Google and other websites are already in Dialbase, with a warning for do-not-call numbers.' },
    { id: 'ext-add', name: 'Add from any page', desc: 'Adds a business from the page you\'re on, with its name, phone, postcode area and your search term filled in.' },
    { id: 'ext-bulk', name: 'Add several at once', desc: 'Lists every number on the page so you can tick the ones to add.' },
  ] },
  { name: 'Notifications', to: '/more/notifications', features: [
    { id: 'note-callbacks', name: 'Callback reminders', desc: 'A notification when a callback you booked is due, or up to 30 minutes before.' },
    { id: 'note-summary', name: 'Morning summary', desc: 'How many are ready to call and which callbacks are booked, on your calling days.' },
    { id: 'note-devices', name: 'Devices', desc: 'Turn notifications on for the Mac Dock app, a browser or your phone. They arrive even when Dialbase is closed.' },
  ] },
  { name: 'Account', to: '/more/settings', features: [
    { id: 'acc-signin', name: 'Sign in', desc: 'Sign in with a password or an emailed link.' },
    { id: 'acc-orgs', name: 'Organisations', desc: 'Keep separate businesses apart, each with its own networks, records, calls and rules. Switch between them from the menu.' },
    { id: 'acc-compliance', name: 'Calling rules', to: '/more/compliance', desc: 'Set your call hours and days, and whether numbers must be checked against TPS/CTPS first.' },
    { id: 'acc-changelog', name: 'Changelog', to: '/more/changelog', desc: 'Every change made to Dialbase, newest first.' },
    { id: 'acc-features', name: 'Features and requests', to: '/more/features', desc: 'This list, with your ratings and notes, and your ideas for what to build next.' },
  ] },
]
export const FEATURES = FEATURE_GROUPS.flatMap((g) => g.features.map((f) => ({ to: g.to, ...f, group: g.name })))
