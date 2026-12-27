import AppError from '../utils/AppError.js'

export default function authorizeRoles(...allowedRoles) {
  return function checkRole(req, res, next) {
    if (!req.auth) return next(new AppError('Authentication required.', 401))
    if (!allowedRoles.includes(req.auth.role)) return next(new AppError('You do not have permission to access this resource.', 403))
    return next()
  }
}
