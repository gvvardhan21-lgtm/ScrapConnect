import Joi from 'joi'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'

export const scrapCategories = SCRAP_CATEGORIES
const statuses = ['active', 'paused', 'accepted', 'cancelled', 'completed']

const title = Joi.string().trim().min(3).max(100)
const description = Joi.string().trim().min(3).max(1500)
const category = Joi.string().valid(...scrapCategories)
const weightKg = Joi.number().min(0.1).max(100000)
const pickupAddress = Joi.string().trim().min(5).max(300)
const city = Joi.string().trim().min(2).max(100)
const locality = Joi.string().trim().min(2).max(100)
const expectedPrice = Joi.alternatives().try(
  Joi.number().min(0).max(1000000000),
  Joi.string().valid(''),
)

export const createScrapSchema = Joi.object({
  title: title.required(),
  description: description.required(),
  category: category.required(),
  weightKg: weightKg.required(),
  pickupAddress: pickupAddress.required(),
  city: city.required(),
  locality: locality.required(),
  expectedPrice,
}).unknown(false)

export const updateScrapSchema = Joi.object({
  title,
  description,
  category,
  weightKg,
  pickupAddress,
  city,
  locality,
  expectedPrice,
  status: Joi.string().valid('active', 'paused', 'cancelled'),
}).min(1).unknown(false)

export const listScrapsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
  category: Joi.string().valid(...scrapCategories),
  status: Joi.string().valid(...statuses),
  listingView: Joi.string().valid('current', 'completed'),
  city: Joi.string().trim().min(2).max(100),
  search: Joi.string().trim().max(100).empty(''),
}).unknown(false)

export const scrapIdSchema = Joi.object({
  listingId: Joi.string().hex().length(24).required(),
})
