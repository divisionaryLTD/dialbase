// Every change to the app gets an entry here, newest first. Shown in More → Changelog.
// New features also go in features.js.
// Each change is { type, text }. Types: 'new', 'improved', 'fixed', 'removed'.
export const CHANGELOG = [
  {
    date: '2026-12-24',
    title: 'Cleaner app icon',
    changes: [
      { type: 'fixed', text: 'The Dock app icon and notifications use the black D again, without the thin line down its left side.' },
      { type: 'fixed', text: 'The Dialbase name, browser tab icon and Changelog are back after another app\'s files were uploaded here by mistake.' },
    ],
  },
  {
    date: '2026-12-24',
    title: 'Notifications',
    changes: [
      { type: 'new', text: 'Notifications in More: turn them on for the Mac Dock app, a browser or your phone. They arrive even when Dialbase is closed.' },
      { type: 'new', text: 'A reminder before each callback you book. Click it to open the record.' },
      { type: 'new', text: 'A morning summary of your calls, on your calling days.' },
      { type: 'improved', text: 'The colour D icon now shows when you add Dialbase to the Dock or a home screen.' },
    ],
  },
  {
    date: '2026-12-24',
    title: 'Full-width layout',
    changes: [
      { type: 'improved', text: 'On a computer, every page now uses the full width of the screen.' },
    ],
  },
  {
    date: '2026-12-24',
    title: 'Changelog labels',
    changes: [
      { type: 'improved', text: 'Every Changelog line is labelled again as New, Improved or Fixed, so you can see at a glance what was added and what was changed.' },
      { type: 'improved', text: 'The newest update is marked Latest.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Features list with ratings and notes',
    changes: [
      { type: 'improved', text: 'Feature requests is now called Features, with two tabs: Features and Feature requests.' },
      { type: 'new', text: 'Features lists everything Dialbase does. Click one to rate it from 0 to 5 stars and add notes.' },
      { type: 'new', text: 'Filter by section or by what you haven\'t rated, and order by lowest or highest rated.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Feature requests',
    changes: [
      { type: 'new', text: 'New Feature requests section under More: note down ideas for Dialbase and mark each one New, Planned or Done.' },
      { type: 'new', text: '"Copy list" copies the requests on screen, ready to paste elsewhere.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Rescan areas',
    changes: [
      { type: 'new', text: 'Every area on the Areas screen now has a Rescan link, so you can look for more businesses in areas that already have some.' },
      { type: 'new', text: '"Rescan all" at the top of the table searches every area shown. Filter first (like Only New) to rescan just those.' },
      { type: 'new', text: 'AI Add record has "Areas with under 10", to top up areas with only a few records.' },
      { type: 'improved', text: 'AI Add record remembers your last search.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'AI Add record can search every area at once',
    changes: [
      { type: 'new', text: 'In AI Add record, choose "All 121 areas" (or type "All") to search every UK postcode area in one go. "Areas with no records" searches only your gaps, and you can type a list like "AB, PO, TS".' },
      { type: 'new', text: 'It shows how many Google searches it will use, and how far it has got. You can stop it, add what it has found, or carry on.' },
      { type: 'improved', text: 'A business found in several areas is added once, covering all of them.' },
      { type: 'fixed', text: 'Fixed the oversized icon at the top of the AI Add record window.' },
      { type: 'fixed', text: 'Duplicate checks and Dashboard totals now count every record. Before, they could stop at 1,000.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'AI Add record finds mobile businesses',
    changes: [
      { type: 'improved', text: 'AI Add record now includes businesses that travel to customers and have no address on Google, like most mobile repairers. Before, Google left them out.' },
      { type: 'improved', text: 'Those businesses are put in the postcode area you searched for, so they count on the Areas screen.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Chrome extension fills in more for you',
    changes: [
      { type: 'improved', text: 'Adding a business from Google now fills in its postcode district from the map pin, or the area you searched for if there\'s no pin.' },
      { type: 'improved', text: 'The note now includes your search term, like "Found on Google Maps. Search term: \'appliance repair aberdeen\'".' },
      { type: 'improved', text: 'The extension has the new Dialbase icon with the light blue centre.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'New browser tab icon',
    changes: [
      { type: 'improved', text: 'The Dialbase icon in your browser tab now has the light blue centre, matching the full logo mark.' },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Analytics: every area in one table',
    changes: [
      { type: 'new', text: 'Analytics now opens on Areas: all 121 UK postcode areas in one table, with how many records are at New, Callback, Interested, Joined, Verified, Not interested and Do not call.' },
      { type: 'new', text: 'Each area shows its progress: No records, None left to call, Only New, In progress or Covered, each in its own colour. Tap one at the top to see just those areas.' },
      { type: 'new', text: 'A bar above the table shows what percentage of areas are Covered, In progress, Only New, None left to call or have No records.' },
      { type: 'new', text: 'Order areas by least or most activity (calls made), and see the calls made in each area in the new Calls column.' },
      { type: 'new', text: 'Filter by network to see the gaps for one service, and tap any column heading to sort by it.' },
      { type: 'new', text: 'Tap a number to open those records. Areas with no one to call have "Find businesses", which opens AI Add record with the place filled in.' },
      { type: 'improved', text: 'The pipeline and today\'s calls are now under Overview.' },
      { type: 'improved', text: 'Filtering records by a postcode area (like PO) now also finds businesses based elsewhere that cover a district in it (like PO19).' },
    ],
  },
  {
    date: '2026-12-22',
    title: 'Dialbase Chrome extension',
    changes: [
      { type: 'new', text: 'New Chrome extension: phone numbers on Google and other websites get a Dialbase icon if they\'re already in your records, or a + to add them.' },
      { type: 'new', text: 'Records added with it show "Via extension" under Added, instead of "Manually", including ones added before this update.' },
      { type: 'new', text: 'The "Added by" filter on the records list has a "Via extension" option.' },
    ],
  },
  {
    date: '2026-12-19',
    title: 'AI Add record searches the UK only',
    changes: [
      { type: 'fixed', text: 'AI Add record now only searches inside the UK. Before, searches could return businesses in the USA.' },
      { type: 'fixed', text: 'Any result without a UK address is left out.' },
    ],
  },
  {
    date: '2026-12-19',
    title: 'Records show how they were added',
    changes: [
      { type: 'new', text: 'Every new record now saves how it was added: Manually, AI Add record or CSV import. It\'s set once and editing the record doesn\'t change it.' },
      { type: 'new', text: 'Shown as "Added" in a record\'s details, with the date. Records added by AI also get an "Added by AI" badge, and an AI tag in the records list.' },
      { type: 'new', text: 'New "Added by" filter on the records list.' },
      { type: 'improved', text: 'Records from before this change show "Not recorded".' },
    ],
  },
  {
    date: '2026-12-19',
    title: 'AI Add record',
    changes: [
      { type: 'new', text: 'New "AI Add record" button in Admin: type what kind of business and where (like "plumbers" in "Chichester") and Dialbase searches Google for them.' },
      { type: 'new', text: 'It reads each business\'s Google listing for name, phone, address and postcode, and its website for an email and the contact\'s name.' },
      { type: 'new', text: 'AI matches each business to your networks and their services, and to the postcode areas it says it covers.' },
      { type: 'new', text: 'Pick which results to add. Businesses already in Dialbase (same name or phone) are flagged and left unticked. Load more gets the next 20.' },
      { type: 'new', text: 'Added records start as New and not TPS-checked, with the Google listing and website saved in the notes.' },
    ],
  },
  {
    date: '2026-12-19',
    title: 'National targeting for networks',
    changes: [
      { type: 'new', text: 'Networks can now target whole postcode areas (like PO or BN) as well as districts (like PO19).' },
      { type: 'new', text: 'New "National" button on the network form adds all 121 UK postcode areas in one go. Typing "National" or "All" does the same.' },
      { type: 'improved', text: 'Coverage counts a joined business in PO19 towards a PO target, and a business covering PO towards any PO district.' },
      { type: 'new', text: 'Clicking an area on the coverage map lists every record in that area.' },
      { type: 'new', text: 'Added this Changelog under More.' },
    ],
  },
]

export const TYPE_LABEL = { new: 'New', improved: 'Improved', fixed: 'Fixed', removed: 'Removed' }
