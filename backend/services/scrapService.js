import mongoose from 'mongoose'
import Scrap from '../models/Scrap.js'
import AppError from '../utils/AppError.js'
import { deleteScrapImages, uploadScrapImages } from './cloudinaryService.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function searchPattern(value) {
  const normalized = value.trim().replace(/\s+/g, ' ')
  return new RegExp(normalized.split(' ').map(escapeRegex).join('\\s+'), 'i')
}

function parseWeightSearch(value) {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*(?:k(?:g)?)?$/i)
  return match ? Number(match[1]) : null
}

export function buildScrapListFilter(customerId, { category, status, city, search, listingView } = {}) {
  const filter = { customer: customerId }
  if (category) filter.category = category
  if (listingView === 'completed') filter.status = 'completed'
  else if (listingView === 'current') filter.status = { $ne: 'completed' }
  else if (status) filter.status = status
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, 'i')
  if (search?.trim()) {
    const pattern = searchPattern(search)
    const alternatives = [
      { title: pattern },
      { description: pattern },
      { category: pattern },
      { city: pattern },
      { locality: pattern },
      { pickupAddress: pattern },
      { status: pattern },
    ]
    const weightKg = parseWeightSearch(search)
    if (weightKg !== null && Number.isFinite(weightKg)) alternatives.push({ weightKg })
    filter.$or = alternatives
  }
  return filter
}

async function findOwnedScrap(listingId, customerId) {
  if (!mongoose.isValidObjectId(listingId)) throw new AppError('Invalid listing ID.', 400)
  const listing = await Scrap.findOne({ _id: listingId, customer: customerId })
  if (!listing) throw new AppError('Scrap listing not found.', 404)
  return listing
}

export async function createScrap(input, files, customerId) {
  const images = await uploadScrapImages(files)
  try {
    const listingInput = { ...input, customer: customerId, images, status: 'active' }
    if (listingInput.expectedPrice === '') listingInput.expectedPrice = null
    const listing = await Scrap.create(listingInput)
    return listing
  } catch (error) {
    await Promise.allSettled(images.map(({ publicId }) => deleteScrapImages([{ publicId }]).catch(() => {})))
    throw error
  }
}

export async function listScraps(customerId, options) {
  const { page, limit, category, status, city, search, listingView } = options
  const filter = buildScrapListFilter(customerId, { category, status, city, search, listingView })

  const [listings, total] = await Promise.all([
    Scrap.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Scrap.countDocuments(filter),
  ])

  return {
    listings,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  }
}

export async function getScrap(listingId, customerId) {
  return findOwnedScrap(listingId, customerId)
}

export async function updateScrap(listingId, input, files, customerId) {
  const listing = await findOwnedScrap(listingId, customerId)
  if (['accepted', 'completed'].includes(listing.status)) {
    throw new AppError('Listings with an accepted offer or completed pickup cannot be changed.', 409)
  }
  const previousImages = listing.images
  const newImages = await uploadScrapImages(files)

  Object.entries(input).forEach(([key, value]) => listing.set(key, key === 'expectedPrice' && value === '' ? null : value))
  if (newImages.length) listing.images = newImages

  try {
    await listing.save()
  } catch (error) {
    await Promise.allSettled(newImages.map(({ publicId }) => deleteScrapImages([{ publicId }]).catch(() => {})))
    throw error
  }

  if (newImages.length && previousImages.length) {
    deleteScrapImages(previousImages).catch((error) => console.error('Could not clean up replaced listing images:', error.message))
  }
  return listing
}

export async function deleteScrap(listingId, customerId) {
  const listing = await findOwnedScrap(listingId, customerId)
  if (['accepted', 'completed'].includes(listing.status)) throw new AppError('Listings with an accepted offer or completed pickup cannot be deleted.', 409)
  await listing.deleteOne()
  if (listing.images.length) {
    deleteScrapImages(listing.images).catch((error) => console.error('Could not clean up deleted listing images:', error.message))
  }
}
