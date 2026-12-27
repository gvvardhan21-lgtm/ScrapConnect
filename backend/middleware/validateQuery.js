import AppError from '../utils/AppError.js'

export default function validateQuery(schema) {
  return function validateRequestQuery(req, res, next) {
    const { error, value } = schema.validate(req.query, { abortEarly: false, convert: true })
    if (error) return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400))
    req.validatedQuery = value
    return next()
  }
}
