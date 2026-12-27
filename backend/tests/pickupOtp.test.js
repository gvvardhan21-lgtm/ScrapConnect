import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import Pickup from '../models/Pickup.js'
import Quotation from '../models/Quotation.js'
import Scrap from '../models/Scrap.js'
import Notification from '../models/Notification.js'
import pickupRoutes from '../routes/pickupRoutes.js'
import authenticate from '../middleware/authenticate.js'
import { regeneratePickupCode, schedulePickup } from '../services/pickupService.js'

const pickupId = '507f1f77bcf86cd799439011'
const customerId = '507f1f77bcf86cd799439012'

test('pickup scheduling generates a six-digit OTP and stores only its bcrypt hash', async t => {
  const quote = { _id: '507f1f77bcf86cd799439013', listing: '507f1f77bcf86cd799439014', customer: customerId, dealer: '507f1f77bcf86cd799439015', pricePerKg: 40 }
  const listing = { _id: quote.listing, title: 'Paper scrap', customer: customerId }
  let created
  t.mock.method(Quotation, 'findOne', async () => quote)
  t.mock.method(Scrap, 'findById', async () => listing)
  t.mock.method(Pickup, 'create', async input => { created = input; return input })
  t.mock.method(Notification, 'create', async () => ({}))
  const result = await schedulePickup(quote._id, customerId, new Date(Date.now() + 3600000))
  assert.match(result.verificationCode, /^\d{6}$/)
  assert.notEqual(created.otpHash, result.verificationCode)
  assert.equal(await bcrypt.compare(result.verificationCode, created.otpHash), true)
  assert.equal(created.otpExpiresAt > new Date(), true)
  assert.equal(Object.hasOwn(created, 'verificationCode'), false)
})

test('verification-code endpoint is authenticated and customer-only', () => {
  const route = pickupRoutes.stack.find(layer => layer.route?.path === '/:pickupId/verification-code')
  assert.ok(route)
  assert.equal(route.route.methods.post, true)
  assert.ok(pickupRoutes.stack.some(layer => layer.handle === authenticate))
  const customerGuard = route.route.stack.find(layer => layer.handle.name === 'checkRole')?.handle
  assert.ok(customerGuard)
  let error
  customerGuard({ auth: { role: 'customer' } }, {}, value => { error = value })
  assert.equal(error, undefined)
  customerGuard({ auth: { role: 'dealer' } }, {}, value => { error = value })
  assert.equal(error.statusCode, 403)
  error = undefined
  customerGuard({ auth: { role: 'admin' } }, {}, value => { error = value })
  assert.equal(error.statusCode, 403)
})

test('customer-owned active pickup regenerates an OTP, stores only its bcrypt hash, and invalidates the previous code', async t => {
  const oldCode = '345678'
  const pickup = { _id: pickupId, customer: customerId, status: 'pickup scheduled', otpHash: await bcrypt.hash(oldCode, 10), otpExpiresAt: new Date(Date.now() + 3600000), otpRegenerationCount: 0, save: async function () {} }
  let query
  t.mock.method(Pickup, 'findOne', filter => { query = filter; return { select: async () => pickup } })
  const result = await regeneratePickupCode(pickupId, customerId)
  assert.deepEqual(query, { _id: pickupId, customer: customerId })
  assert.match(result.verificationCode, /^\d{6}$/)
  assert.equal(await bcrypt.compare(result.verificationCode, pickup.otpHash), true)
  assert.equal(await bcrypt.compare(oldCode, pickup.otpHash), false)
  assert.notEqual(pickup.otpHash, result.verificationCode)
  assert.ok(result.expiresAt > new Date())
  assert.equal(pickup.otpRegenerationCount, 1)
})

test('unrelated customer cannot access or regenerate another customer pickup code', async t => {
  let filter
  t.mock.method(Pickup, 'findOne', value => { filter = value; return { select: async () => null } })
  await assert.rejects(() => regeneratePickupCode(pickupId, '507f1f77bcf86cd799439099'), error => error.statusCode === 404)
  assert.equal(filter.customer, '507f1f77bcf86cd799439099')
})

test('OTP regeneration is limited to five requests per 15-minute window', async t => {
  const pickup = { _id: pickupId, customer: customerId, status: 'requested', otpHash: 'hash', otpExpiresAt: new Date(Date.now() + 3600000), otpRegenerationCount: 5, otpRegenerationWindowStartedAt: new Date(), save: async () => assert.fail('must not save') }
  t.mock.method(Pickup, 'findOne', () => ({ select: async () => pickup }))
  await assert.rejects(() => regeneratePickupCode(pickupId, customerId), error => error.statusCode === 429)
})

test('code regeneration is rejected after pickup completion, collection, or cancellation', async t => {
  let pickup
  t.mock.method(Pickup, 'findOne', () => ({ select: async () => pickup }))
  for (const status of ['collected', 'completed', 'cancelled']) {
    pickup = { _id: pickupId, customer: customerId, status }
    await assert.rejects(() => regeneratePickupCode(pickupId, customerId), error => error.statusCode === 409)
  }
})
