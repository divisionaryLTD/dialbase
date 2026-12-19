// Every change to the app gets an entry here, newest first. Shown in More → Changelog.
export const CHANGELOG = [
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
