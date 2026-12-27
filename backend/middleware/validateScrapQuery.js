import AppError from '../utils/AppError.js'

export default function validateScrapQuery(schema) {
  return function validateQuery(req, res, next) {
    const { error, value } = schema.validate(req.query, { abortEarly: false, convert: true, stripUnknown: false })
    if (error) return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400))
    req.validatedQuery = value
    return next()
  }
}
