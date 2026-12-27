import mongoose from 'mongoose'
import Complaint from '../models/Complaint.js'
import Pickup from '../models/Pickup.js'
import Quotation from '../models/Quotation.js'
import Scrap from '../models/Scrap.js'
import Transaction from '../models/Transaction.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function buildAdminListingFilter({ search = '', category, status, city, locality } = {}) {
  const filter = {}
  if (category) filter.category = category
  if (status) filter.status = status
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i')
  if (locality) filter.locality = new RegExp(`^${escapeRegex(locality)}$`, 'i')
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ title: pattern }, { description: pattern }]
  }
  return filter
}

const listingProjection = 'customer title description category weightKg images.url pickupAddress city locality expectedPrice status createdAt updatedAt'

export async function listAdminListings(options) {
  const { page, limit } = options
  const filter = buildAdminListingFilter(options)
  const [listings, total] = await Promise.all([
    Scrap.find(filter).select(listingProjection).populate('customer', 'name email').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Scrap.countDocuments(filter),
  ])
  return { listings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function getAdminListing(listingId) {
  if (!mongoose.isValidObjectId(listingId)) throw new AppError('Invalid listing ID.', 400)
  const listing = await Scrap.findById(listingId).select(listingProjection).populate('customer', 'name email').lean()
  if (!listing) throw new AppError('Scrap listing not found.', 404)
  return listing
}

export async function listAdminPickups({ page, limit, status }) {
  const filter = status ? { status } : {}
  const projection = 'listing quotation customer dealer scheduledFor status actualWeightKg agreedPricePerKg history transaction createdAt updatedAt'
  const [pickups, total] = await Promise.all([
    Pickup.find(filter).select(projection)
      .populate('listing', 'title category weightKg city locality')
      .populate('customer', 'name email').populate('dealer', 'name businessName email')
      .populate('quotation', 'pricePerKg estimatedTotalPrice status validUntil')
      .sort({ scheduledFor: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Pickup.countDocuments(filter),
  ])
  const results = pickups.map(pickup => {
    const collectedEvent = pickup.history?.find(event => event.status === 'collected')
    const completedEvent = pickup.history?.find(event => event.status === 'completed')
    return {
      _id: pickup._id,
      listing: pickup.listing,
      quotation: pickup.quotation,
      customer: pickup.customer,
      dealer: pickup.dealer,
      scheduledFor: pickup.scheduledFor,
      status: pickup.status,
      actualWeightKg: pickup.actualWeightKg,
      agreedPricePerKg: pickup.agreedPricePerKg,
      transaction: pickup.transaction,
      history: (pickup.history || []).map(({ status: eventStatus, actor, note, at }) => ({ status: eventStatus, actor, note, at })),
      createdAt: pickup.createdAt,
      updatedAt: pickup.updatedAt,
      otpVerification: ['collected', 'completed'].includes(pickup.status) ? 'verified' : pickup.status === 'cancelled' ? 'not completed' : 'pending',
      collectedAt: collectedEvent?.at || null,
      completedAt: completedEvent?.at || null,
    }
  })
  return { pickups: results, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

async function transactionFilter({ category, customerId, dealerId, dateFrom, dateTo, search }) {
  const filter = { status: 'recorded' }
  if (customerId) filter.customer = customerId
  if (dealerId) filter.dealer = dealerId
  if (dateFrom || dateTo) {
    const range = {}
    if (dateFrom) range.$gte = dateFrom
    if (dateTo) {
      const inclusiveDate = new Date(dateTo)
      // The date filters are UTC calendar dates; keep the exclusive upper bound in UTC.
      inclusiveDate.setUTCDate(inclusiveDate.getUTCDate() + 1)
      range.$lt = inclusiveDate
    }
    filter.createdAt = range
  }
  if (category) {
    const listingIds = await Scrap.distinct('_id', { category })
    filter.listing = { $in: listingIds }
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    const [users, listings] = await Promise.all([
      User.find({ role: { $in: ['customer', 'dealer'] }, $or: [{ name: pattern }, { email: pattern }, { businessName: pattern }] }).select('_id').lean(),
      Scrap.find({ title: pattern }).select('_id').lean(),
    ])
    const ids = users.map(user => user._id)
    filter.$or = [{ customer: { $in: ids } }, { dealer: { $in: ids } }, { listing: { $in: listings.map(listing => listing._id) } }]
  }
  return filter
}

export async function listAdminTransactions(options) {
  const { page, limit } = options
  const filter = await transactionFilter(options)
  const [transactions, total] = await Promise.all([
    Transaction.find(filter).select('pickup listing quotation customer dealer actualWeightKg pricePerKg amount status createdAt')
      .populate('pickup', 'status scheduledFor actualWeightKg history')
      .populate('listing', 'title category city locality weightKg')
      .populate('quotation', 'pricePerKg estimatedTotalPrice status')
      .populate('customer', 'name email').populate('dealer', 'name businessName email')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ])
  return { transactions, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

const userComplaintPopulate = { path: 'submittedBy', select: 'name email role' }
const complaintDetailsPopulate = [
  userComplaintPopulate,
  { path: 'relatedListing', select: 'title category status city locality weightKg' },
  { path: 'relatedTransaction', select: 'amount actualWeightKg pricePerKg createdAt status' },
  { path: 'resolutionNotes.admin', select: 'name email' },
]

export async function createComplaint(userId, role, input) {
  if (!['customer', 'dealer'].includes(role)) throw new AppError('Only customers and dealers can submit complaints.', 403)
  let transaction
  if (input.relatedTransaction) {
    transaction = await Transaction.findOne({ _id: input.relatedTransaction, [role]: userId }).select('listing')
    if (!transaction) throw new AppError('Related transaction not found for this account.', 404)
  }
  if (input.relatedListing) {
    const ownsListing = role === 'customer'
      ? await Scrap.exists({ _id: input.relatedListing, customer: userId })
      : await Quotation.exists({ listing: input.relatedListing, dealer: userId }) || await Transaction.exists({ listing: input.relatedListing, dealer: userId })
    if (!ownsListing) throw new AppError('Related listing is not associated with this account.', 403)
  }
  if (transaction && input.relatedListing && String(transaction.listing) !== String(input.relatedListing)) {
    throw new AppError('Related listing and transaction do not match.', 400)
  }
  const complaint = await Complaint.create({ ...input, submittedBy: userId, submittedByRole: role })
  return Complaint.findById(complaint._id).populate(complaintDetailsPopulate)
}

export async function listMyComplaints(userId, { page, limit }) {
  const filter = { submittedBy: userId }
  const [complaints, total] = await Promise.all([
    Complaint.find(filter).populate([{ path: 'relatedListing', select: 'title category' }, { path: 'relatedTransaction', select: 'amount actualWeightKg createdAt' }]).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Complaint.countDocuments(filter),
  ])
  return { complaints, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function getMyComplaint(complaintId, userId) {
  if (!mongoose.isValidObjectId(complaintId)) throw new AppError('Invalid complaint ID.', 400)
  const complaint = await Complaint.findOne({ _id: complaintId, submittedBy: userId }).populate([{ path: 'relatedListing', select: 'title category' }, { path: 'relatedTransaction', select: 'amount actualWeightKg createdAt' }]).lean()
  if (!complaint) throw new AppError('Complaint not found.', 404)
  return complaint
}

export async function listAdminComplaints({ page, limit, search, status, priority }) {
  const filter = { ...(status && { status }), ...(priority && { priority }) }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ subject: pattern }, { description: pattern }]
  }
  const [complaints, total] = await Promise.all([
    Complaint.find(filter).populate(complaintDetailsPopulate).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Complaint.countDocuments(filter),
  ])
  return { complaints, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function getAdminComplaint(complaintId) {
  if (!mongoose.isValidObjectId(complaintId)) throw new AppError('Invalid complaint ID.', 400)
  const complaint = await Complaint.findById(complaintId).populate(complaintDetailsPopulate).lean()
  if (!complaint) throw new AppError('Complaint not found.', 404)
  return complaint
}

const complaintTransitions = { open: ['in_review', 'resolved', 'rejected'], in_review: ['resolved', 'rejected'], resolved: [], rejected: [] }
export function canTransitionComplaint(currentStatus, nextStatus) {
  return complaintTransitions[currentStatus]?.includes(nextStatus) || false
}

export async function updateAdminComplaint(complaintId, adminId, input) {
  if (!mongoose.isValidObjectId(complaintId)) throw new AppError('Invalid complaint ID.', 400)
  const complaint = await Complaint.findById(complaintId)
  if (!complaint) throw new AppError('Complaint not found.', 404)
  if (input.status && !canTransitionComplaint(complaint.status, input.status)) throw new AppError('Invalid complaint status transition.', 409)
  if (input.status) complaint.status = input.status
  if (input.priority) complaint.priority = input.priority
  if (input.resolutionNote) complaint.resolutionNotes.push({ admin: adminId, note: input.resolutionNote })
  if (['resolved', 'rejected'].includes(input.status)) complaint.resolvedAt = new Date()
  complaint.lastReviewedBy = adminId
  await complaint.save()
  return getAdminComplaint(complaint._id)
}
