import test from 'node:test'
import assert from 'node:assert/strict'
import Complaint from '../models/Complaint.js'
import Pickup from '../models/Pickup.js'
import Quotation from '../models/Quotation.js'
import Scrap from '../models/Scrap.js'
import Transaction from '../models/Transaction.js'
import { createComplaint, listAdminListings, listAdminPickups, listAdminTransactions, canTransitionComplaint } from '../services/adminOperationsService.js'
import { adminComplaintQuerySchema, adminListingQuerySchema, adminPickupQuerySchema, adminTransactionQuerySchema, complaintSubmissionSchema, complaintUpdateSchema } from '../validation/adminOperationsValidation.js'

const userId = '507f1f77bcf86cd799439011'
const listingId = '507f1f77bcf86cd799439012'

test('admin listing filters validate category, status, city, locality, search, and pagination', () => {
  const valid = adminListingQuerySchema.validate({ page: '2', limit: '12', category: 'Metal', status: 'active', city: 'Pune', locality: 'Aundh', search: 'scrap' })
  assert.equal(valid.error, undefined)
  assert.equal(valid.value.page, 2)
  assert.equal(valid.value.category, 'Metal')
  assert.ok(adminListingQuerySchema.validate({ category: 'Ceramic' }).error)
  assert.ok(adminListingQuerySchema.validate({ status: 'pending' }).error)
})

test('admin pickup and transaction query schemas reject invalid filters and transaction date ranges', () => {
  assert.equal(adminPickupQuerySchema.validate({ status: 'collected', page: '1' }).error, undefined)
  assert.ok(adminPickupQuerySchema.validate({ status: 'unknown' }).error)
  assert.ok(adminTransactionQuerySchema.validate({ dateFrom: '2026-12-04', dateTo: '2026-12-02' }).error)
  assert.ok(adminTransactionQuerySchema.validate({ customerId: 'not-an-object-id' }).error)
  assert.ok(adminTransactionQuerySchema.validate({ category: 'Ceramic' }).error)
})

test('complaint submission and admin update schemas validate allowed fields and required text', () => {
  assert.equal(complaintSubmissionSchema.validate({ subject: 'Pickup issue', description: 'The scheduled pickup did not happen as expected.', relatedListing: listingId }).error, undefined)
  assert.ok(complaintSubmissionSchema.validate({ subject: 'short', description: 'too short', relatedListing: listingId }).error)
  assert.equal(complaintSubmissionSchema.validate({ subject: 'General support request', description: 'I need help understanding the marketplace process.' }).error, undefined)
  assert.equal(adminComplaintQuerySchema.validate({ status: 'in_review', priority: 'high', page: '1' }).error, undefined)
  assert.equal(complaintUpdateSchema.validate({ status: 'resolved', resolutionNote: 'Issue addressed.' }).error, undefined)
  assert.ok(complaintUpdateSchema.validate({ status: 'pending' }).error)
})

test('admin listings use database filters, pagination, and customer projection', async t => {
  let capturedFilter; let capturedSkip; let capturedLimit; let projection
  const records = [{ _id: listingId, title: 'Metal pieces', customer: { name: 'Customer', email: 'customer@example.test' } }]
  const query = { select(value) { projection = value; return this }, populate() { return this }, sort() { return this }, skip(value) { capturedSkip = value; return this }, limit(value) { capturedLimit = value; return this }, lean() { return Promise.resolve(records) } }
  t.mock.method(Scrap, 'find', filter => { capturedFilter = filter; return query })
  t.mock.method(Scrap, 'countDocuments', async () => 22)
  const result = await listAdminListings({ page: 2, limit: 10, search: 'Metal', category: 'Metal', status: 'active', city: 'Pune', locality: 'Aundh' })
  assert.equal(capturedFilter.category, 'Metal')
  assert.equal(capturedFilter.status, 'active')
  assert.equal(capturedFilter.city.source, '^Pune$')
  assert.equal(capturedFilter.locality.source, '^Aundh$')
  assert.equal(capturedSkip, 10); assert.equal(capturedLimit, 10)
  assert.equal(projection.includes('images.url'), true)
  assert.equal(projection.includes('images.publicId'), false)
  assert.deepEqual(result.pagination, { page: 2, limit: 10, total: 22, pages: 3 })
  assert.equal(result.listings[0].customer.email, 'customer@example.test')
})

test('admin pickup list excludes OTP fields and returns verification and completion state', async t => {
  let projection
  const at = new Date()
  const record = { _id: listingId, status: 'completed', otpHash: 'do-not-return', otpAttempts: 4, otpLockedAt: at, history: [{ status: 'collected', actor: userId, at }, { status: 'completed', actor: userId, at }], actualWeightKg: 4.2 }
  const query = { select(value) { projection = value; return this }, populate() { return this }, sort() { return this }, skip() { return this }, limit() { return this }, lean() { return Promise.resolve([record]) } }
  t.mock.method(Pickup, 'find', () => query)
  t.mock.method(Pickup, 'countDocuments', async () => 1)
  const result = await listAdminPickups({ page: 1, limit: 10, status: 'completed' })
  assert.equal(projection.includes('otpHash'), false)
  assert.equal(projection.includes('otpAttempts'), false)
  assert.equal(result.pickups[0].otpVerification, 'verified')
  assert.equal(result.pickups[0].actualWeightKg, 4.2)
  assert.equal(result.pickups[0].completedAt, at)
  assert.equal(Object.hasOwn(result.pickups[0], 'otpHash'), false)
  assert.equal(Object.hasOwn(result.pickups[0], 'otpAttempts'), false)
})

test('admin transactions are queried as recorded read-only records with the requested page', async t => {
  let capturedFilter; let capturedSkip
  const query = { select() { return this }, populate() { return this }, sort() { return this }, skip(value) { capturedSkip = value; return this }, limit() { return this }, lean() { return Promise.resolve([{ _id: listingId, status: 'recorded', amount: 45, actualWeightKg: 3 }]) } }
  t.mock.method(Transaction, 'find', filter => { capturedFilter = filter; return query })
  t.mock.method(Transaction, 'countDocuments', async () => 1)
  const result = await listAdminTransactions({ page: 2, limit: 5, search: '', category: '', dateFrom: undefined, dateTo: undefined })
  assert.deepEqual(capturedFilter, { status: 'recorded' })
  assert.equal(capturedSkip, 5)
  assert.equal(result.transactions[0].actualWeightKg, 3)
})

test('admin transaction dateTo filter ends at midnight UTC on the following day', async t => {
  let capturedFilter
  const query = { select() { return this }, populate() { return this }, sort() { return this }, skip() { return this }, limit() { return this }, lean() { return Promise.resolve([]) } }
  t.mock.method(Transaction, 'find', filter => { capturedFilter = filter; return query })
  t.mock.method(Transaction, 'countDocuments', async () => 0)
  await listAdminTransactions({ page: 1, limit: 10, search: '', dateFrom: new Date('2026-03-08T00:00:00.000Z'), dateTo: new Date('2026-03-08T00:00:00.000Z') })
  assert.equal(capturedFilter.createdAt.$gte.toISOString(), '2026-03-08T00:00:00.000Z')
  assert.equal(capturedFilter.createdAt.$lt.toISOString(), '2026-03-09T00:00:00.000Z')
})

test('customer complaint creation checks listing ownership and stores the authenticated submitter', async t => {
  let created
  t.mock.method(Scrap, 'exists', async filter => filter._id === listingId && filter.customer === userId ? { _id: listingId } : null)
  t.mock.method(Complaint, 'create', async input => { created = input; return { _id: '507f1f77bcf86cd799439014' } })
  t.mock.method(Complaint, 'findById', () => ({ populate: async () => ({ _id: '507f1f77bcf86cd799439014', submittedBy: userId, subject: 'Pickup issue' }) }))
  const result = await createComplaint(userId, 'customer', { subject: 'Pickup issue', description: 'The scheduled pickup did not happen as expected.', relatedListing: listingId, priority: 'normal' })
  assert.equal(created.submittedBy, userId)
  assert.equal(created.submittedByRole, 'customer')
  assert.equal(result.submittedBy, userId)
})

test('complaint reference to another customer listing is rejected before creation', async t => {
  let createCalled = false
  t.mock.method(Scrap, 'exists', async () => null)
  t.mock.method(Complaint, 'create', async () => { createCalled = true })
  await assert.rejects(() => createComplaint(userId, 'customer', { subject: 'Pickup issue', description: 'The scheduled pickup did not happen as expected.', relatedListing: listingId }), /not associated with this account/)
  assert.equal(createCalled, false)
})

test('dealer complaint listing references require an associated quotation', async t => {
  let created
  t.mock.method(Quotation, 'exists', async filter => filter.listing === listingId && filter.dealer === userId ? { _id: listingId } : null)
  t.mock.method(Complaint, 'create', async input => { created = input; return { _id: '507f1f77bcf86cd799439015' } })
  t.mock.method(Complaint, 'findById', () => ({ populate: async () => ({ _id: '507f1f77bcf86cd799439015', submittedBy: userId }) }))
  const result = await createComplaint(userId, 'dealer', { subject: 'Listing concern', description: 'I need to report an issue with this customer listing.', relatedListing: listingId })
  assert.equal(created.submittedByRole, 'dealer')
  assert.equal(result.submittedBy, userId)
})

test('complaint transaction references must belong to the submitting role account', async t => {
  let createCalled = false
  t.mock.method(Transaction, 'findOne', () => ({ select: async () => null }))
  t.mock.method(Complaint, 'create', async () => { createCalled = true })
  await assert.rejects(() => createComplaint(userId, 'dealer', { subject: 'Transaction issue', description: 'I need help with a transaction on my account.', relatedTransaction: listingId }), /Related transaction not found/)
  assert.equal(createCalled, false)
})

test('complaint status transitions prevent reopening resolved or rejected complaints', () => {
  assert.equal(canTransitionComplaint('open', 'in_review'), true)
  assert.equal(canTransitionComplaint('in_review', 'resolved'), true)
  assert.equal(canTransitionComplaint('resolved', 'open'), false)
  assert.equal(canTransitionComplaint('rejected', 'in_review'), false)
})
