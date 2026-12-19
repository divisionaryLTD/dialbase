import { api } from './api.js'
import { verification } from './constants.js'

// Keeps Joined ⇄ Verified in step with the answers: a joined record whose core fields are
// complete and whose required-to-verify questions are all answered becomes Verified, and
// goes back to Joined if one of those is cleared. Returns the (possibly updated) record.
export async function syncVerified(record, networks, answers) {
  const v = verification(record, networks, answers)
  if (record.status === 'joined' && v.ready) return api.updateRecord(record.id, { status: 'verified' })
  if (record.status === 'verified' && !v.ready) return api.updateRecord(record.id, { status: 'joined' })
  return record
}
