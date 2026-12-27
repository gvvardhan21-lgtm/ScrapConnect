import asyncHandler from '../utils/asyncHandler.js'
import { createComplaint, getMyComplaint, listMyComplaints } from '../services/adminOperationsService.js'

export const create = asyncHandler(async (req, res) => {
  const complaint = await createComplaint(req.auth.id, req.auth.role, req.body)
  res.status(201).json({ success: true, message: 'Complaint submitted.', data: { complaint } })
})
export const mine = asyncHandler(async (req, res) => {
  const result = await listMyComplaints(req.auth.id, req.validatedQuery)
  res.json({ success: true, data: result })
})
export const mineDetails = asyncHandler(async (req, res) => {
  const complaint = await getMyComplaint(req.params.complaintId, req.auth.id)
  res.json({ success: true, data: { complaint } })
})
