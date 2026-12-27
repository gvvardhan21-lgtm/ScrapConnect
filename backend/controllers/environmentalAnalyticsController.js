import asyncHandler from '../utils/asyncHandler.js'
import { getEnvironmentalCategories, getEnvironmentalMonthly, getEnvironmentalOverview } from '../services/environmentalAnalyticsService.js'

export const overview = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getEnvironmentalOverview(req.validatedQuery) })
})
export const categories = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getEnvironmentalCategories(req.validatedQuery) })
})
export const monthly = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getEnvironmentalMonthly(req.validatedQuery) })
})
