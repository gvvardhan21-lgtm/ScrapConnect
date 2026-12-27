import Joi from 'joi'

const password = Joi.string().min(8).max(72).custom((value, helpers) => {
  if (Buffer.byteLength(value, 'utf8') > 72) return helpers.error('string.max')
  return value
}).required().messages({ 'string.max': 'Password must be no more than 72 UTF-8 bytes.' })

export const customerRegistrationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().email().max(254).required(),
  password,
  phone: Joi.string().trim().max(25).optional().allow(''),
}).unknown(false)

export const dealerRegistrationSchema = Joi.object({
  businessName: Joi.string().trim().min(2).max(120).required(),
  contactName: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().email().max(254).required(),
  password,
  phone: Joi.string().trim().min(7).max(25).required(),
}).unknown(false)

export const loginSchema = Joi.object({
  email: Joi.string().trim().email().max(254).required(),
  password: Joi.string().min(1).max(72).required(),
}).unknown(false)

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().min(1).max(72).required(),
  newPassword: password,
  confirmPassword: Joi.string().min(1).max(72).valid(Joi.ref('newPassword')).required().messages({
    'any.only': 'New password and confirmation do not match.',
  }),
}).unknown(false)
