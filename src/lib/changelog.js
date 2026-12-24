// Every change to the app gets an entry here, newest first. Shown in More → Changelog.
// New features also go in features.js.
export const CHANGELOG = [
  {
    date: '2026-12-23',
    title: 'Features list with ratings and notes',
    changes: [
      'Feature requests is now called Features, with two tabs: Features and Feature requests.',
      'Features lists everything Dialbase does. Click one to rate it from 0 to 5 stars and add notes.',
      'Filter by section or by what you haven\'t rated, and order by lowest or highest rated.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'Feature requests',
    changes: [
      'New Feature requests section under More: note down ideas for Dialbase and mark each one New, Planned or Done.',
      '"Copy list" copies the requests on screen, ready to paste elsewhere.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'Rescan areas',
    changes: [
      'Every area on the Areas screen now has a Rescan link, so you can look for more businesses in areas that already have some.',
      '"Rescan all" at the top of the table searches every area shown. Filter first (like Only New) to rescan just those.',
      'AI Add record has "Areas with under 10", to top up areas with only a few records.',
      'AI Add record remembers your last search.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'AI Add record can search every area at once',
    changes: [
      'In AI Add record, choose "All 121 areas" (or type "All") to search every UK postcode area in one go. "Areas with no records" searches only your gaps, and you can type a list like "AB, PO, TS".',
      'It shows how many Google searches it will use, and how far it has got. You can stop it, add what it has found, or carry on.',
      'A business found in several areas is added once, covering all of them.',
      'Fixed the oversized icon at the top of the AI Add record window.',
      'Duplicate checks and Dashboard totals now count every record. Before, they could stop at 1,000.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'AI Add record finds mobile businesses',
    changes: [
      'AI Add record now includes businesses that travel to customers and have no address on Google, like most mobile repairers. Before, Google left them out.',
      'Those businesses are put in the postcode area you searched for, so they count on the Areas screen.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'Chrome extension fills in more for you',
    changes: [
      'Adding a business from Google now fills in its postcode district from the map pin, or the area you searched for if there\'s no pin.',
      'The note now includes your search term, like "Found on Google Maps. Search term: \'appliance repair aberdeen\'".',
      'The extension has the new Dialbase icon with the light blue centre.',
    ],
  },
  {
    date: '2026-12-23',
    title: 'New browser tab icon',
    changes: ['The Dialbase icon in your browser tab now has the light blue centre, matching the full logo mark.'],
  },
  {
    date: '2026-12-23',
    title: 'Analytics: every area in one table',
    changes: [
      'Analytics now opens on Areas: all 121 UK postcode areas in one table, with how many records are at New, Callback, Interested, Joined, Verified, Not interested and Do not call.',
      'Each area shows its progress: No records, None left to call, Only New, In progress or Covered, each in its own colour. Tap one at the top to see just those areas.',
      'A bar above the table shows what percentage of areas are Covered, In progress, Only New, None left to call or have No records.',
      'Order areas by least or most activity (calls made), and see the calls made in each area in the new Calls column.',
      'Filter by network to see the gaps for one service, and tap any column heading to sort by it.',
      'Tap a number to open those records. Areas with no one to call have "Find businesses", which opens AI Add record with the place filled in.',
      'The pipeline and today\'s calls are now under Overview.',
      'Filtering records by a postcode area (like PO) now also finds businesses based elsewhere that cover a district in it (like PO19).',
    ],
  },
  {
    date: '2026-12-22',
    title: 'Dialbase Chrome extension',
    changes: [
      'New Chrome extension: phone numbers on Google and other websites get a Dialbase icon if they\'re already in your records, or a + to add them.',
      'Records added with it show "Via extension" under Added, instead of "Manually", including ones added before this update.',
      'The "Added by" filter on the records list has a "Via extension" option.',
    ],
  },
  {
    date: '2026-12-19',
    title: 'AI Add record searches the UK only',
    changes: [
      'AI Add record now only searches inside the UK. Before, searches could return businesses in the USA.',
      'Any result without a UK address is left out.',
    ],
  },
  {
    date: '2026-12-19',
    title: 'Records show how they were added',
    changes: [
      'Every new record now saves how it was added: Manually, AI Add record or CSV import. It\'s set once and editing the record doesn\'t change it.',
      'Shown as "Added" in a record\'s details, with the date. Records added by AI also get an "Added by AI" badge, and an AI tag in the records list.',
      'New "Added by" filter on the records list.',
      'Records from before this change show "Not recorded".',
    ],
  },
  {
    date: '2026-12-19',
    title: 'AI Add record',
    changes: [
      'New "AI Add record" button in Admin: type what kind of business and where (like "plumbers" in "Chichester") and Dialbase searches Google for them.',
      'It reads each business\'s Google listing for name, phone, address and postcode, and its website for an email and the contact\'s name.',
      'AI matches each business to your networks and their services, and to the postcode areas it says it covers.',
      'Pick which results to add. Businesses already in Dialbase (same name or phone) are flagged and left unticked. Load more gets the next 20.',
      'Added records start as New and not TPS-checked, with the Google listing and website saved in the notes.',
    ],
  },
  {
    date: '2026-12-19',
    title: 'National targeting for networks',
    changes: [
      'Networks can now target whole postcode areas (like PO or BN) as well as districts (like PO19).',
      'New "National" button on the network form adds all 121 UK postcode areas in one go. Typing "National" or "All" does the same.',
      'Coverage counts a joined business in PO19 towards a PO target, and a business covering PO towards any PO district.',
      'Clicking an area on the coverage map lists every record in that area.',
      'Added this Changelog under More.',
    ],
  },
]
