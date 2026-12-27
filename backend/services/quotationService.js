import mongoose from 'mongoose'
import Notification from '../models/Notification.js'
import Quotation from '../models/Quotation.js'
import Scrap from '../models/Scrap.js'
import AppError from '../utils/AppError.js'

const listingPopulate = { path: 'listing', select: 'title category weightKg city locality status customer' }

export function buildMarketplaceFilter({category,minWeightKg,maxWeightKg,city,locality,search,dealerId}) {
  category=category?.trim()||undefined;city=city?.trim()||undefined;locality=locality?.trim()||undefined;search=search?.trim()||undefined
  const filter = { status: 'active', ...(dealerId && { customer: { $ne: dealerId } }) }
  if (category) filter.category = category
  if (minWeightKg != null || maxWeightKg != null) filter.weightKg = { ...(minWeightKg != null && { $gte: minWeightKg }), ...(maxWeightKg != null && { $lte: maxWeightKg }) }
  if (city) filter.city = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
  if (locality) filter.locality = new RegExp(`^${locality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
  if (search) { const safe=search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); filter.$or=[{title:new RegExp(safe,'i')},{description:new RegExp(safe,'i')},{city:new RegExp(safe,'i')},{locality:new RegExp(safe,'i')}] }
  return filter
}

export async function browseMarketplace(options, dealerId) {
  const { page, limit } = options
  const filter = buildMarketplaceFilter({...options,dealerId})
  const [listings, total] = await Promise.all([
    Scrap.find(filter).select('title description category weightKg city locality pickupAddress images createdAt customer expectedPrice status').populate('customer', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Scrap.countDocuments(filter),
  ])
  return { listings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

export async function submitQuotation(listingId, dealerId, input) {
  if (!mongoose.isValidObjectId(listingId)) throw new AppError('Invalid listing ID.', 400)
  const listing = await Scrap.findById(listingId)
  if (!listing || listing.status !== 'active') throw new AppError('This listing is not available for quotations.', 404)
  if (String(listing.customer) === String(dealerId)) throw new AppError('You cannot quote on your own listing.', 403)
  const duplicate = await Quotation.findOne({ listing: listingId, dealer: dealerId, status: 'active' })
  if (duplicate) throw new AppError('You already have an active quotation for this listing. Withdraw it before submitting another.', 409)
  const quotation = await Quotation.create({
    listing: listing._id, customer: listing.customer, dealer: dealerId,
    pricePerKg: input.pricePerKg, estimatedTotalPrice: Math.round(input.pricePerKg * listing.weightKg * 100) / 100,
    message: input.message, validUntil: input.validUntil,
  })
  await Notification.create({ recipient: listing.customer, type: 'quotation_received', listing: listing._id, quotation: quotation._id, message: `A dealer sent a quotation for ${listing.title}.` })
  return quotation.populate([{ path: 'dealer', select: 'name businessName email' }, listingPopulate])
}

export async function listListingQuotations(listingId, customerId) {
  const listing = await Scrap.findOne({ _id: listingId, customer: customerId })
  if (!listing) throw new AppError('Scrap listing not found.', 404)
  const quotations = await Quotation.find({ listing: listingId }).populate('dealer', 'name businessName email verificationStatus').sort({ estimatedTotalPrice: -1, createdAt: -1 })
  return { listing, quotations }
}

export async function listDealerQuotations(dealerId) {
  return Quotation.find({ dealer: dealerId }).populate(listingPopulate).sort({ createdAt: -1 })
}

export async function decideQuotation(quotationId, customerId, decision) {
  if (!mongoose.isValidObjectId(quotationId)) throw new AppError('Invalid quotation ID.', 400)
  const quotation = await Quotation.findOne({ _id: quotationId, customer: customerId })
  if (!quotation) throw new AppError('Quotation not found.', 404)
  if (quotation.status !== 'active' || quotation.validUntil <= new Date()) throw new AppError('This quotation is no longer active.', 409)
  const listing = await Scrap.findOne({ _id: quotation.listing, customer: customerId, status: 'active' })
  if (!listing) throw new AppError('This listing is no longer available.', 409)
  if (decision === 'accepted') {
    const updated = await Quotation.findOneAndUpdate({ _id: quotation._id, status: 'active' }, { $set: { status: 'accepted' } }, { new: true })
    if (!updated) throw new AppError('Quotation was updated by another request.', 409)
    await Quotation.updateMany({ listing: listing._id, _id: { $ne: quotation._id }, status: 'active' }, { $set: { status: 'closed' } })
    listing.status = 'accepted'
    await listing.save()
  } else {
    quotation.status = 'rejected'
    await quotation.save()
  }
  await Notification.create({ recipient: quotation.dealer, type: decision === 'accepted' ? 'quotation_accepted' : 'quotation_rejected', listing: listing._id, quotation: quotation._id, message: `Your quotation for ${listing.title} was ${decision}.` })
  return quotation
}

export async function withdrawQuotation(quotationId, dealerId) {
  if (!mongoose.isValidObjectId(quotationId)) throw new AppError('Invalid quotation ID.', 400)
  const quotation = await Quotation.findOneAndUpdate({ _id: quotationId, dealer: dealerId, status: 'active' }, { $set: { status: 'withdrawn' } }, { new: true })
  if (!quotation) throw new AppError('Active quotation not found.', 404)
  return quotation
}
