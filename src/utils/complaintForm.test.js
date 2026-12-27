import test from 'node:test'
import assert from 'node:assert/strict'
import { validateComplaintForm } from './complaintForm.js'

test('complaint form accepts subject and description within backend limits', () => {
  assert.equal(validateComplaintForm({
    subject: 'Pickup concern',
    description: 'The agreed pickup time passed and the collection did not happen.',
  }), '')
})

test('complaint form rejects too-short and too-long text', () => {
  assert.match(validateComplaintForm({ subject: 'Help', description: 'A'.repeat(20) }), /Subject/)
  assert.match(validateComplaintForm({ subject: 'Valid subject', description: 'short' }), /Description/)
  assert.match(validateComplaintForm({ subject: 'S'.repeat(121), description: 'A'.repeat(20) }), /Subject/)
  assert.match(validateComplaintForm({ subject: 'Valid subject', description: 'A'.repeat(3001) }), /Description/)
})

test('complaint form validates trimmed text', () => {
  assert.equal(validateComplaintForm({ subject: '   ', description: '                         ' }).startsWith('Subject'), true)
})
