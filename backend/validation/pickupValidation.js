import Joi from 'joi'
export const createPickupSchema=Joi.object({scheduledFor:Joi.date().greater('now').required()}).unknown(false)
export const pickupUpdateSchema=Joi.object({status:Joi.string().valid('confirmed','assigned','pickup scheduled','collected','completed','cancelled').required(),otp:Joi.string().length(6).when('status',{is:'collected',then:Joi.required()}),actualWeightKg:Joi.number().positive().max(100000).when('status',{is:'collected',then:Joi.required()}),note:Joi.string().trim().max(300).allow('')}).unknown(false)
