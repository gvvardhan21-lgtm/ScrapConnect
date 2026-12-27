import mongoose from 'mongoose'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'

const responseFields = 'name email phone businessName role verificationStatus dealerProfile isActive createdAt verificationReviewedBy verificationReviewedAt verificationRejectionReason'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function listFilter(role, { search = '', status } = {}) {
  const filter = { role }
  if (status && role === 'dealer') filter.verificationStatus = status
  if (search) {
    const safe = new RegExp(escapeRegex(search), 'i')
    filter.$or = [{ name: safe }, { email: safe }, ...(role === 'dealer' ? [{ businessName: safe }] : [])]
  }
  return filter
}

async function listAccounts(role, options) {
  const { page, limit } = options
  const filter = listFilter(role, options)
  const [accounts, total] = await Promise.all([
    User.find(filter).select(responseFields).populate('verificationReviewedBy', 'name').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ])
  return { accounts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function listCustomers(options) {
  return listAccounts('customer', options)
}

export async function listDealers(options) {
  return listAccounts('dealer', options)
}

export async function reviewDealer(dealerId, adminId, { status, reason = '' }) {
  if (!mongoose.isValidObjectId(dealerId)) throw new AppError('Invalid dealer ID.', 400)
  const now = new Date()
  const update = {
    $set: {
      verificationStatus: status,
      verificationReviewedBy: adminId,
      verificationReviewedAt: now,
      verificationRejectionReason: status === 'rejected' ? reason : undefined,
    },
  }
  const dealer = await User.findOneAndUpdate(
    { _id: dealerId, role: 'dealer', verificationStatus: 'pending' },
    update,
    { new: true, runValidators: true },
  ).select(responseFields).populate('verificationReviewedBy', 'name').lean()
  if (dealer) return dealer

  const existing = await User.exists({ _id: dealerId, role: 'dealer' })
  if (!existing) throw new AppError('Dealer not found.', 404)
  throw new AppError('Only a pending dealer can be approved or rejected.', 409)
}

export { listFilter }
