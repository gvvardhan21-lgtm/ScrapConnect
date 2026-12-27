import Joi from 'joi'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'

export const marketplaceQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(12),
  category: Joi.string().trim().empty('').valid(...SCRAP_CATEGORIES).optional(),
  minWeightKg: Joi.number().min(0.1),
  maxWeightKg: Joi.number().min(0.1),
  city: Joi.string().trim().empty('').min(2).max(100).optional(),
  locality: Joi.string().trim().empty('').min(2).max(100).optional(),
  search: Joi.string().trim().empty('').min(1).max(100).optional(),
}).unknown(false).custom((value, helpers) => value.minWeightKg != null && value.maxWeightKg != null && value.minWeightKg > value.maxWeightKg ? helpers.error('any.invalid') : value)

export const createQuotationSchema = Joi.object({
  pricePerKg: Joi.number().positive().max(1000000).required(),
  message: Joi.string().trim().min(3).max(1000).required(),
  validUntil: Joi.date().greater('now').required().custom((value, helpers) => value.getTime() > Date.now() + 30 * 86400000 ? helpers.error('date.max') : value).messages({ 'date.max': 'Quotation validity cannot exceed 30 days.' }),
}).unknown(false)

export const quotationIdSchema = Joi.object({ quotationId: Joi.string().hex().length(24).required() }).unknown(false)
export const listingIdSchema = Joi.object({ listingId: Joi.string().hex().length(24).required() }).unknown(false)
