import Joi from 'joi'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'

const pickupStatuses = ['requested', 'confirmed', 'assigned', 'pickup scheduled', 'collected', 'completed', 'cancelled']
const complaintStatuses = ['open', 'in_review', 'resolved', 'rejected']
const complaintPriorities = ['low', 'normal', 'high']

export const adminListingQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''), category: Joi.string().valid(...SCRAP_CATEGORIES),
  status: Joi.string().valid('active', 'paused', 'accepted', 'cancelled', 'completed'),
  city: Joi.string().trim().min(2).max(100), locality: Joi.string().trim().min(2).max(100),
}).unknown(false)

export const adminPickupQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid(...pickupStatuses),
}).unknown(false)

export const adminTransactionQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''), category: Joi.string().valid(...SCRAP_CATEGORIES),
  customerId: Joi.string().hex().length(24), dealerId: Joi.string().hex().length(24),
  dateFrom: Joi.date().iso(), dateTo: Joi.date().iso(),
}).unknown(false).custom((value, helpers) => value.dateFrom && value.dateTo && value.dateFrom > value.dateTo ? helpers.error('any.invalid') : value)

export const adminComplaintQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  status: Joi.string().valid(...complaintStatuses), priority: Joi.string().valid(...complaintPriorities),
}).unknown(false)

export const userComplaintQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20),
}).unknown(false)

export const complaintSubmissionSchema = Joi.object({
  subject: Joi.string().trim().min(5).max(120).required(),
  description: Joi.string().trim().min(20).max(3000).required(),
  relatedListing: Joi.string().hex().length(24), relatedTransaction: Joi.string().hex().length(24),
  priority: Joi.string().valid(...complaintPriorities).default('normal'),
}).unknown(false)

export const complaintUpdateSchema = Joi.object({
  status: Joi.string().valid(...complaintStatuses),
  priority: Joi.string().valid(...complaintPriorities),
  resolutionNote: Joi.string().trim().min(1).max(1000),
}).min(1).unknown(false)
