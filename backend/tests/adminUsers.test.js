import test from 'node:test'
import assert from 'node:assert/strict'
import authorizeRoles from '../middleware/authorizeRoles.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { listCustomers, listDealers, listFilter, reviewDealer } from '../services/adminUserService.js'
import { adminUserListQuerySchema, dealerVerificationSchema } from '../validation/adminUserValidation.js'

const customerId = '507f1f77bcf86cd799439011'
const dealerId = '507f1f77bcf86cd799439012'
const adminId = '507f1f77bcf86cd799439013'

test('admin authorization accepts admins and rejects missing, customer, and dealer identities', () => {
  const middleware = authorizeRoles('admin')
  let nextError
  middleware({ auth: { role: 'admin' } }, {}, error => { nextError = error })
  assert.equal(nextError, undefined)
  middleware({ auth: { role: 'customer' } }, {}, error => { nextError = error })
  assert.equal(nextError.statusCode, 403)
  middleware({ auth: { role: 'dealer' } }, {}, error => { nextError = error })
  assert.equal(nextError.statusCode, 403)
  middleware({}, {}, error => { nextError = error })
  assert.equal(nextError.statusCode, 401)
})

test('admin user query validation sanitizes pagination and rejects unsupported filters', () => {
  const result = adminUserListQuerySchema.validate({ page: '2', limit: '10', search: '  Asha  ', status: 'pending' })
  assert.equal(result.error, undefined)
  assert.deepEqual(result.value, { page: 2, limit: 10, search: 'Asha', status: 'pending' })
  assert.ok(adminUserListQuerySchema.validate({ page: '0' }).error)
  assert.ok(adminUserListQuerySchema.validate({ limit: '101' }).error)
  assert.ok(adminUserListQuerySchema.validate({ status: 'active' }).error)
  assert.ok(adminUserListQuerySchema.validate({ search: 'x'.repeat(101) }).error)
})

test('admin customer and dealer filters search only account identity fields and apply dealer verification status', () => {
  const customerFilter = listFilter('customer', { search: 'Asha.*', page: 1, limit: 20 })
  assert.equal(customerFilter.role, 'customer')
  assert.equal(customerFilter.$or.length, 2)
  assert.equal(customerFilter.$or[0].name.source, 'Asha\\.\\*')
  assert.equal(customerFilter.$or[1].email.source, 'Asha\\.\\*')

  const dealerFilter = listFilter('dealer', { search: 'Green', status: 'pending' })
  assert.equal(dealerFilter.role, 'dealer')
  assert.equal(dealerFilter.verificationStatus, 'pending')
  assert.equal(dealerFilter.$or.length, 3)
  assert.ok(listFilter('customer', { status: 'pending' }).verificationStatus === undefined)
})

test('customer listing applies pagination and returns projected records with pagination metadata', async t => {
  const rows = [{ _id: customerId, name: 'Asha', email: 'asha@example.test', createdAt: new Date() }]
  const calls = { filter: null, projection: '', skip: 0, limit: 0 }
  const query = {
    select(value) { calls.projection = value; return this },
    populate() { return this },
    sort() { return this },
    skip(value) { calls.skip = value; return this },
    limit(value) { calls.limit = value; return this },
    lean() { return Promise.resolve(rows) },
  }
  t.mock.method(User, 'find', filter => { calls.filter = filter; return query })
  t.mock.method(User, 'countDocuments', async () => 21)
  const result = await listCustomers({ page: 2, limit: 10, search: 'Asha' })
  assert.equal(calls.filter.role, 'customer')
  assert.equal(calls.skip, 10)
  assert.equal(calls.limit, 10)
  assert.equal(calls.projection.includes('password'), false)
  assert.equal(calls.projection.includes('tokenVersion'), false)
  assert.deepEqual(result.accounts, rows)
  assert.deepEqual(result.pagination, { page: 2, limit: 10, total: 21, pages: 3 })
})

test('dealer listing applies verification status and account search', async t => {
  const calls = { filter: null }
  const rows = [{ _id: dealerId, name: 'ReUse', businessName: 'ReUse Metals', verificationStatus: 'pending' }]
  const query = { select() { return this }, populate() { return this }, sort() { return this }, skip() { return this }, limit() { return this }, lean() { return Promise.resolve(rows) } }
  t.mock.method(User, 'find', filter => { calls.filter = filter; return query })
  t.mock.method(User, 'countDocuments', async () => 1)
  const result = await listDealers({ page: 1, limit: 10, search: 'ReUse', status: 'pending' })
  assert.equal(calls.filter.role, 'dealer')
  assert.equal(calls.filter.verificationStatus, 'pending')
  assert.equal(calls.filter.$or.length, 3)
  assert.equal(result.accounts[0].businessName, 'ReUse Metals')
})

test('pending dealer can be approved and review actor and timestamp are stored', async t => {
  let captured
  const reviewedAt = new Date()
  const dealer = { _id: dealerId, role: 'dealer', verificationStatus: 'verified', verificationReviewedBy: adminId, verificationReviewedAt: reviewedAt }
  const query = { select() { return this }, populate() { return this }, lean() { return Promise.resolve(dealer) } }
  t.mock.method(User, 'findOneAndUpdate', (filter, update, options) => { captured = { filter, update, options }; return query })
  const result = await reviewDealer(dealerId, adminId, { status: 'verified' })
  assert.equal(captured.filter._id, dealerId)
  assert.equal(captured.filter.role, 'dealer')
  assert.equal(captured.filter.verificationStatus, 'pending')
  assert.equal(captured.update.$set.verificationStatus, 'verified')
  assert.equal(captured.update.$set.verificationReviewedBy, adminId)
  assert.ok(captured.update.$set.verificationReviewedAt instanceof Date)
  assert.equal(captured.options.runValidators, true)
  assert.equal(result.verificationStatus, 'verified')
})

test('pending dealer can be rejected with a recorded reason', async t => {
  let capturedUpdate
  const query = { select() { return this }, populate() { return this }, lean() { return Promise.resolve({ _id: dealerId, verificationStatus: 'rejected' }) } }
  t.mock.method(User, 'findOneAndUpdate', (_filter, update) => { capturedUpdate = update; return query })
  await reviewDealer(dealerId, adminId, { status: 'rejected', reason: 'Documents could not be verified.' })
  assert.equal(capturedUpdate.$set.verificationStatus, 'rejected')
  assert.equal(capturedUpdate.$set.verificationRejectionReason, 'Documents could not be verified.')
})

test('verification validation rejects unsupported actions and requires a rejection reason', () => {
  assert.equal(dealerVerificationSchema.validate({ status: 'verified' }).error, undefined)
  assert.equal(dealerVerificationSchema.validate({ status: 'rejected', reason: 'Incomplete documents' }).error, undefined)
  assert.ok(dealerVerificationSchema.validate({ status: 'pending' }).error)
  assert.ok(dealerVerificationSchema.validate({ status: 'rejected' }).error)
  assert.ok(dealerVerificationSchema.validate({ status: 'verified', reason: 'should not be accepted' }).error)
})

test('review transition rejects a dealer that is no longer pending', async t => {
  const query = { select() { return this }, populate() { return this }, lean() { return Promise.resolve(null) } }
  t.mock.method(User, 'findOneAndUpdate', () => query)
  t.mock.method(User, 'exists', async () => ({ _id: dealerId }))
  await assert.rejects(() => reviewDealer(dealerId, adminId, { status: 'verified' }), error => error instanceof AppError && error.statusCode === 409)
})
