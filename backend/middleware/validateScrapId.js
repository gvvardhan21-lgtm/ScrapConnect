import AppError from '../utils/AppError.js'

export default function validateScrapId(schema) {
  return function validateParams(req, res, next) {
    const { error, value } = schema.validate(req.params, { abortEarly: false, convert: true })
    if (error) return next(new AppError('Invalid listing ID.', 400))
    req.validatedParams = value
    return next()
  }
}
