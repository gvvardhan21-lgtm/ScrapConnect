import Joi from 'joi'

export const adminUserListQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  status: Joi.string().valid('pending', 'verified', 'rejected'),
}).unknown(false)

export const dealerVerificationSchema = Joi.object({
  status: Joi.string().valid('verified', 'rejected').required(),
  reason: Joi.string().trim().max(300).allow('').when('status', { is: 'rejected', then: Joi.required(), otherwise: Joi.forbidden() }),
}).unknown(false)
