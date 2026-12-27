import AppError from '../utils/AppError.js'

export default function validate(schema) {
  return function validateRequest(req, res, next) {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: false, convert: true })
    if (error) return next(new AppError(error.details.map((detail) => detail.message).join(' '), 400))
    req.body = value
    return next()
  }
}
