import asyncHandler from '../utils/asyncHandler.js'
import { createScrap, deleteScrap, getScrap, listScraps, updateScrap } from '../services/scrapService.js'
import { classifyScrapImage } from '../services/aiClassificationService.js'

export const classifyListingImage = asyncHandler(async (req, res) => {
  const prediction = await classifyScrapImage(req.file)
  res.status(200).json({ success: true, data: { prediction } })
})

export const createListing = asyncHandler(async (req, res) => {
  const listing = await createScrap(req.body, req.files, req.auth.id)
  res.status(201).json({ success: true, message: 'Scrap listing created.', data: { listing } })
})

export const getMyListings = asyncHandler(async (req, res) => {
  const result = await listScraps(req.auth.id, req.validatedQuery)
  res.status(200).json({ success: true, data: result })
})

export const getListing = asyncHandler(async (req, res) => {
  const listing = await getScrap(req.validatedParams.listingId, req.auth.id)
  res.status(200).json({ success: true, data: { listing } })
})

export const updateListing = asyncHandler(async (req, res) => {
  const listing = await updateScrap(req.validatedParams.listingId, req.body, req.files, req.auth.id)
  res.status(200).json({ success: true, message: 'Scrap listing updated.', data: { listing } })
})

export const deleteListing = asyncHandler(async (req, res) => {
  await deleteScrap(req.validatedParams.listingId, req.auth.id)
  res.status(200).json({ success: true, message: 'Scrap listing deleted.' })
})
