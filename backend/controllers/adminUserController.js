import asyncHandler from '../utils/asyncHandler.js'
import { listCustomers, listDealers, reviewDealer } from '../services/adminUserService.js'

export const customers = asyncHandler(async (req, res) => {
  const result = await listCustomers(req.validatedQuery)
  res.json({ success: true, data: { customers: result.accounts, pagination: result.pagination } })
})

export const dealers = asyncHandler(async (req, res) => {
  const result = await listDealers(req.validatedQuery)
  res.json({ success: true, data: { dealers: result.accounts, pagination: result.pagination } })
})

export const updateDealerVerification = asyncHandler(async (req, res) => {
  const dealer = await reviewDealer(req.params.dealerId, req.auth.id, req.body)
  const message = req.body.status === 'verified' ? 'Dealer approved.' : 'Dealer rejected.'
  res.json({ success: true, message, data: { dealer } })
})
