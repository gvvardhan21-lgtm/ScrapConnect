import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'
import Scrap from '../models/Scrap.js'
import Transaction from '../models/Transaction.js'

const periodFor = ({ dateFrom, dateTo } = {}) => ({ dateFrom: dateFrom || null, dateTo: dateTo || null, timezone: 'UTC' })

export function buildAnalyticsMatch({ dateFrom, dateTo } = {}) {
  const match = { status: 'recorded', actualWeightKg: { $type: 'number', $gt: 0, $lte: 100000 } }
  if (dateFrom || dateTo) {
    match.createdAt = {}
    if (dateFrom) match.createdAt.$gte = new Date(`${dateFrom}T00:00:00.000Z`)
    if (dateTo) {
      const endExclusive = new Date(`${dateTo}T00:00:00.000Z`)
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1)
      match.createdAt.$lt = endExclusive
    }
  }
  return match
}

const validObjectIdExpression = field => ({ $eq: [{ $type: field }, 'objectId'] })
const nonNullCount = field => ({ $size: { $filter: { input: field, as: 'ref', cond: { $ne: ['$$ref', null] } } } })

export function buildOverviewPipeline(match) {
  return [
    { $match: match },
    { $group: {
      _id: null,
      verifiedScrapCollectedKg: { $sum: '$actualWeightKg' },
      validRecordedTransactions: { $sum: 1 },
      pickupIds: { $addToSet: { $cond: [validObjectIdExpression('$pickup'), '$pickup', null] } },
      customerIds: { $addToSet: { $cond: [validObjectIdExpression('$customer'), '$customer', null] } },
      dealerIds: { $addToSet: { $cond: [validObjectIdExpression('$dealer'), '$dealer', null] } },
      transactionsMissingPickupReference: { $sum: { $cond: [validObjectIdExpression('$pickup'), 0, 1] } },
      transactionsMissingCustomerReference: { $sum: { $cond: [validObjectIdExpression('$customer'), 0, 1] } },
      transactionsMissingDealerReference: { $sum: { $cond: [validObjectIdExpression('$dealer'), 0, 1] } },
    } },
    { $project: {
      _id: 0,
      verifiedScrapCollectedKg: 1,
      validRecordedTransactions: 1,
      completedPickups: nonNullCount('$pickupIds'),
      participatingCustomers: nonNullCount('$customerIds'),
      participatingDealers: nonNullCount('$dealerIds'),
      transactionsMissingPickupReference: 1,
      transactionsMissingCustomerReference: 1,
      transactionsMissingDealerReference: 1,
    } },
  ]
}

export function buildCategoryPipeline(match, scrapCollectionName = Scrap.collection.name) {
  return [
    { $match: match },
    { $lookup: { from: scrapCollectionName, localField: 'listing', foreignField: '_id', as: 'listingRecord' } },
    { $addFields: { listingCategory: { $arrayElemAt: ['$listingRecord.category', 0] } } },
    { $facet: {
      categories: [
        { $match: { listingCategory: { $in: [...SCRAP_CATEGORIES] } } },
        { $group: { _id: '$listingCategory', verifiedScrapCollectedKg: { $sum: '$actualWeightKg' }, transactionCount: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ],
      unavailable: [
        { $match: { listingCategory: { $nin: [...SCRAP_CATEGORIES] } } },
        { $count: 'transactionCount' },
      ],
    } },
  ]
}

export function buildMonthlyPipeline(match) {
  return [
    { $match: { ...match, createdAt: { ...(match.createdAt || {}), $type: 'date' } } },
    { $addFields: { month: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' } } } },
    { $group: {
      _id: '$month',
      verifiedScrapCollectedKg: { $sum: '$actualWeightKg' },
      transactionCount: { $sum: 1 },
      pickupIds: { $addToSet: { $cond: [validObjectIdExpression('$pickup'), '$pickup', null] } },
    } },
    { $project: { _id: 0, month: '$_id', verifiedScrapCollectedKg: 1, transactionCount: 1, completedPickups: nonNullCount('$pickupIds') } },
    { $sort: { month: 1 } },
  ]
}

export async function getEnvironmentalOverview(filters = {}) {
  const rows = await Transaction.aggregate(buildOverviewPipeline(buildAnalyticsMatch(filters)))
  const metrics = rows[0] || {
    verifiedScrapCollectedKg: 0, validRecordedTransactions: 0, completedPickups: 0,
    participatingCustomers: 0, participatingDealers: 0,
    transactionsMissingPickupReference: 0, transactionsMissingCustomerReference: 0, transactionsMissingDealerReference: 0,
  }
  return { period: periodFor(filters), metrics }
}

export async function getEnvironmentalCategories(filters = {}) {
  const [result = { categories: [], unavailable: [] }] = await Transaction.aggregate(buildCategoryPipeline(buildAnalyticsMatch(filters)))
  const byCategory = new Map((result.categories || []).map(row => [row._id, row]))
  return {
    period: periodFor(filters),
    categories: SCRAP_CATEGORIES.map(category => {
      const row = byCategory.get(category)
      return { category, verifiedScrapCollectedKg: row?.verifiedScrapCollectedKg || 0, transactionCount: row?.transactionCount || 0 }
    }),
    transactionsWithUnavailableCategory: result.unavailable?.[0]?.transactionCount || 0,
  }
}

export async function getEnvironmentalMonthly(filters = {}) {
  const months = await Transaction.aggregate(buildMonthlyPipeline(buildAnalyticsMatch(filters)))
  return { period: periodFor(filters), months: months.map(({ month, verifiedScrapCollectedKg, completedPickups, transactionCount }) => ({ month, verifiedScrapCollectedKg, completedPickups, transactionCount })) }
}
