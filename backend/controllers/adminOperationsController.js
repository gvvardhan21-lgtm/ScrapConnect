import asyncHandler from '../utils/asyncHandler.js'
import { SCRAP_CATEGORIES, AI_SUPPORTED_CATEGORIES } from '../constants/scrapCategories.js'
import {
  getAdminComplaint, getAdminListing, listAdminComplaints, listAdminListings,
  listAdminPickups, listAdminTransactions, updateAdminComplaint,
} from '../services/adminOperationsService.js'

export const listings = asyncHandler(async (req, res) => {
  const result = await listAdminListings(req.validatedQuery)
  res.json({ success: true, data: result })
})
export const listingDetails = asyncHandler(async (req, res) => {
  const listing = await getAdminListing(req.params.listingId)
  res.json({ success: true, data: { listing } })
})
export const pickups = asyncHandler(async (req, res) => {
  const result = await listAdminPickups(req.validatedQuery)
  res.json({ success: true, data: result })
})
export const transactions = asyncHandler(async (req, res) => {
  const result = await listAdminTransactions(req.validatedQuery)
  res.json({ success: true, data: result })
})
export const complaints = asyncHandler(async (req, res) => {
  const result = await listAdminComplaints(req.validatedQuery)
  res.json({ success: true, data: result })
})
export const complaintDetails = asyncHandler(async (req, res) => {
  const complaint = await getAdminComplaint(req.params.complaintId)
  res.json({ success: true, data: { complaint } })
})
export const updateComplaint = asyncHandler(async (req, res) => {
  const complaint = await updateAdminComplaint(req.params.complaintId, req.auth.id, req.body)
  res.json({ success: true, data: { complaint } })
})
export const categories = (_req, res) => res.json({ success: true, data: { categories: SCRAP_CATEGORIES.map(name => ({ name, aiSupported: AI_SUPPORTED_CATEGORIES.includes(name) })) } })
