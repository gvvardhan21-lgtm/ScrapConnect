import Joi from 'joi'

function validUtcDate(value, helpers) {
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return helpers.error('any.invalid')
  return value
}

export const analyticsDateQuerySchema = Joi.object({
  dateFrom: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom(validUtcDate),
  dateTo: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom(validUtcDate),
}).unknown(false).custom((value, helpers) => value.dateFrom && value.dateTo && value.dateFrom > value.dateTo ? helpers.error('any.invalid') : value)
