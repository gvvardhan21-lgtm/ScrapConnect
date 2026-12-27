import test from 'node:test'
import assert from 'node:assert/strict'
import Transaction from '../models/Transaction.js'
import Pickup from '../models/Pickup.js'
import Scrap from '../models/Scrap.js'
import RewardRule from '../models/RewardRule.js'
import mongoose from 'mongoose'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import { updatePickup } from '../services/pickupService.js'
import {
  buildAnalyticsMatch, buildCategoryPipeline, buildMonthlyPipeline, buildOverviewPipeline,
  getEnvironmentalCategories, getEnvironmentalMonthly, getEnvironmentalOverview,
} from '../services/environmentalAnalyticsService.js'
import { analyticsDateQuerySchema } from '../validation/analyticsValidation.js'

const stage = (pipeline, name) => pipeline.find(item => item[name])?.[name]

test('environmental analytics endpoints use admin role middleware semantics', () => {
  const middleware = authorizeRoles('admin')
  let error
  middleware({ auth: { role: 'admin' } }, {}, nextError => { error = nextError })
  assert.equal(error, undefined)
  middleware({ auth: { role: 'customer' } }, {}, nextError => { error = nextError })
  assert.equal(error.statusCode, 403)
  middleware({ auth: { role: 'dealer' } }, {}, nextError => { error = nextError })
  assert.equal(error.statusCode, 403)
  middleware({}, {}, nextError => { error = nextError })
  assert.equal(error.statusCode, 401)
})

test('analytics date filters require valid UTC calendar dates and reject reversed ranges', () => {
  assert.equal(analyticsDateQuerySchema.validate({ dateFrom: '2026-12-01', dateTo: '2026-12-31' }).error, undefined)
  assert.ok(analyticsDateQuerySchema.validate({ dateFrom: '2026-02-30' }).error)
  assert.ok(analyticsDateQuerySchema.validate({ dateFrom: '12/01/2026' }).error)
  assert.ok(analyticsDateQuerySchema.validate({ dateFrom: '2026-12-02', dateTo: '2026-12-01' }).error)
  assert.ok(analyticsDateQuerySchema.validate({ unexpected: 'value' }).error)
})

test('date match uses UTC start-of-day and exclusive next-day end boundary', () => {
  const match = buildAnalyticsMatch({ dateFrom: '2026-12-01', dateTo: '2026-12-02' })
  assert.equal(match.status, 'recorded')
  assert.deepEqual(match.actualWeightKg, { $type: 'number', $gt: 0, $lte: 100000 })
  assert.equal(match.createdAt.$gte.toISOString(), '2026-12-01T00:00:00.000Z')
  assert.equal(match.createdAt.$lt.toISOString(), '2026-12-03T00:00:00.000Z')
})

test('overview aggregation sums verified actual weight and counts distinct pickup/customer/dealer references', () => {
  const pipeline = buildOverviewPipeline(buildAnalyticsMatch())
  const match = stage(pipeline, '$match')
  assert.equal(match.status, 'recorded')
  assert.deepEqual(match.actualWeightKg, { $type: 'number', $gt: 0, $lte: 100000 })
  const group = stage(pipeline, '$group')
  assert.deepEqual(group.verifiedScrapCollectedKg, { $sum: '$actualWeightKg' })
  assert.deepEqual(group.pickupIds.$addToSet.$cond[0], { $eq: [{ $type: '$pickup' }, 'objectId'] })
  assert.deepEqual(group.customerIds.$addToSet.$cond[0], { $eq: [{ $type: '$customer' }, 'objectId'] })
  assert.deepEqual(group.dealerIds.$addToSet.$cond[0], { $eq: [{ $type: '$dealer' }, 'objectId'] })
  assert.equal(group.transactionsMissingPickupReference.$sum.$cond[1], 0)
  assert.equal(group.transactionsMissingCustomerReference.$sum.$cond[1], 0)
  assert.equal(group.transactionsMissingDealerReference.$sum.$cond[1], 0)
})

test('overview reports zero metrics for an empty transaction aggregation', async t => {
  t.mock.method(Transaction, 'aggregate', async () => [])
  const result = await getEnvironmentalOverview()
  assert.deepEqual(result.metrics, {
    verifiedScrapCollectedKg: 0, validRecordedTransactions: 0, completedPickups: 0,
    participatingCustomers: 0, participatingDealers: 0,
    transactionsMissingPickupReference: 0, transactionsMissingCustomerReference: 0, transactionsMissingDealerReference: 0,
  })
  assert.deepEqual(result.period, { dateFrom: null, dateTo: null, timezone: 'UTC' })
})

test('category aggregation keeps missing/deleted listings out of category totals and counts them separately', () => {
  const pipeline = buildCategoryPipeline(buildAnalyticsMatch(), 'scraps')
  assert.deepEqual(stage(pipeline, '$lookup'), { from: 'scraps', localField: 'listing', foreignField: '_id', as: 'listingRecord' })
  const facets = stage(pipeline, '$facet')
  assert.deepEqual(facets.categories[0].$match.listingCategory.$in, [...SCRAP_CATEGORIES])
  assert.deepEqual(facets.unavailable[0].$match.listingCategory.$nin, [...SCRAP_CATEGORIES])
  assert.deepEqual(stage(pipeline, '$match').actualWeightKg, { $type: 'number', $gt: 0, $lte: 100000 })
})

test('category response emits zeroes for absent classes and separately reports unavailable categories', async t => {
  t.mock.method(Transaction, 'aggregate', async () => [{ categories: [{ _id: 'Metal', verifiedScrapCollectedKg: 8.5, transactionCount: 2 }], unavailable: [{ transactionCount: 3 }] }])
  const result = await getEnvironmentalCategories()
  assert.equal(result.categories.length, SCRAP_CATEGORIES.length)
  assert.deepEqual(result.categories.find(item => item.category === 'Metal'), { category: 'Metal', verifiedScrapCollectedKg: 8.5, transactionCount: 2 })
  assert.deepEqual(result.categories.find(item => item.category === 'Cardboard'), { category: 'Cardboard', verifiedScrapCollectedKg: 0, transactionCount: 0 })
  assert.equal(result.transactionsWithUnavailableCategory, 3)
})

test('monthly grouping uses UTC calendar months and distinct pickup IDs', () => {
  const pipeline = buildMonthlyPipeline(buildAnalyticsMatch({ dateFrom: '2026-12-01', dateTo: '2026-12-31' }))
  const match = stage(pipeline, '$match')
  assert.equal(match.createdAt.$type, 'date')
  const month = stage(pipeline, '$addFields').month.$dateToString
  assert.equal(month.timezone, 'UTC')
  assert.equal(month.format, '%Y-%m')
  const group = stage(pipeline, '$group')
  assert.deepEqual(group.verifiedScrapCollectedKg, { $sum: '$actualWeightKg' })
  assert.ok(group.pickupIds.$addToSet)
})

test('monthly response is empty when there are no grouped transaction records', async t => {
  t.mock.method(Transaction, 'aggregate', async () => [])
  const result = await getEnvironmentalMonthly({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
  assert.deepEqual(result.months, [])
  assert.deepEqual(result.period, { dateFrom: '2026-01-01', dateTo: '2026-01-31', timezone: 'UTC' })
})

test('invalid/missing references do not change valid-weight total and pickup uniqueness remains schema enforced', () => {
  const group = stage(buildOverviewPipeline(buildAnalyticsMatch()), '$group')
  assert.equal(group.validRecordedTransactions.$sum, 1)
  assert.equal(group.transactionsMissingPickupReference.$sum.$cond[2], 1)
  assert.equal(group.transactionsMissingCustomerReference.$sum.$cond[2], 1)
  assert.equal(group.transactionsMissingDealerReference.$sum.$cond[2], 1)
  assert.equal(Transaction.schema.path('pickup').options.unique, true)
})

test('pickup completion still creates one transaction and updates pickup within the session callback', async t => {
  const pickupId = '507f1f77bcf86cd799439014'
  const dealerId = '507f1f77bcf86cd799439015'
  const customerId = '507f1f77bcf86cd799439016'
  const initial = { _id: pickupId, dealer: dealerId, status: 'collected', transaction: null, history: [] }
  let saveOptions
  const current = {
    _id: pickupId, dealer: dealerId, status: 'collected', transaction: null, history: [],
    actualWeightKg: 2.5, agreedPricePerKg: 20, listing: '507f1f77bcf86cd799439017',
    quotation: '507f1f77bcf86cd799439018', customer: customerId,
    async save(options) { saveOptions = options },
  }
  let findOneCalls = 0; let transactionCreateArgs
  let listingUpdateArgs
  const session = { withTransaction: async callback => callback(), endSession: async () => {} }
  t.mock.method(Pickup, 'findOne', () => {
    const document = findOneCalls++ === 0 ? initial : current
    return { session() { return this }, select: async () => document }
  })
  t.mock.method(Pickup, 'findById', async () => ({ _id: pickupId, status: 'completed' }))
  t.mock.method(Transaction, 'create', async (...args) => { transactionCreateArgs = args; return [{ _id: '507f1f77bcf86cd799439019' }] })
  t.mock.method(Scrap, 'updateOne', async (...args) => { listingUpdateArgs = args; return { acknowledged: true, modifiedCount: 1 } })
  t.mock.method(RewardRule, 'findOne', () => ({ sort() { return this }, session: async () => null }))
  t.mock.method(mongoose, 'startSession', async () => session)
  const result = await updatePickup(pickupId, dealerId, 'completed', {})
  assert.equal(result.status, 'completed')
  assert.equal(transactionCreateArgs[0][0].actualWeightKg, 2.5)
  assert.equal(transactionCreateArgs[0][0].amount, 50)
  assert.equal(transactionCreateArgs[1].session, session)
  assert.deepEqual(listingUpdateArgs[0], { _id: current.listing, status: 'accepted' })
  assert.deepEqual(listingUpdateArgs[1], { $set: { status: 'completed' } })
  assert.equal(listingUpdateArgs[2].session, session)
  assert.equal(saveOptions.session, session)
  assert.equal(current.status, 'completed')
})
