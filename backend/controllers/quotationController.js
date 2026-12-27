import asyncHandler from '../utils/asyncHandler.js'
import AppError from '../utils/AppError.js'
import { browseMarketplace, decideQuotation, listDealerQuotations, listListingQuotations, submitQuotation, withdrawQuotation } from '../services/quotationService.js'

export const marketplace = asyncHandler(async (req, res) => {
  const { error, value } = req.querySchema.validate(req.query, { abortEarly: false, convert: true })
  if (error) throw new AppError(error.details.map((item) => item.message).join(' '), 400)
  res.status(200).json({ success: true, data: await browseMarketplace(value, req.auth.id) })
})

export const createQuotation = asyncHandler(async (req, res) => {
  const quotation = await submitQuotation(req.validatedParams.listingId, req.auth.id, req.body)
  res.status(201).json({ success: true, message: 'Quotation submitted and customer notified.', data: { quotation } })
})

export const customerListingQuotations = asyncHandler(async (req, res) => {
  const data = await listListingQuotations(req.validatedParams.listingId, req.auth.id)
  res.status(200).json({ success: true, data })
})

export const dealerQuotations = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { quotations: await listDealerQuotations(req.auth.id) } })
})

export const acceptQuotation = asyncHandler(async (req, res) => {
  const quotation = await decideQuotation(req.validatedParams.quotationId, req.auth.id, 'accepted')
  res.status(200).json({ success: true, message: 'Quotation accepted; pickup scheduling is available.', data: { quotation } })
})

export const rejectQuotation = asyncHandler(async (req, res) => {
  const quotation = await decideQuotation(req.validatedParams.quotationId, req.auth.id, 'rejected')
  res.status(200).json({ success: true, message: 'Quotation rejected.', data: { quotation } })
})

export const withdrawDealerQuotation = asyncHandler(async (req, res) => {
  const quotation = await withdrawQuotation(req.validatedParams.quotationId, req.auth.id)
  res.status(200).json({ success: true, message: 'Quotation withdrawn.', data: { quotation } })
})
