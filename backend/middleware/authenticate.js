import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { env } from '../config/env.js'

export default asyncHandler(async function authenticate(req, res, next) {
  const [scheme, token, extra] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token || extra) throw new AppError('Authentication required.', 401)
  let claims
  try { claims = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) }
  catch { throw new AppError('Invalid or expired access token.', 401) }
  if (!claims.sub || typeof claims.sub !== 'string' || !mongoose.isValidObjectId(claims.sub) || !Number.isInteger(claims.tv) || !Number.isInteger(claims.exp)) {
    throw new AppError('Invalid access token.', 401)
  }
  const user = await User.findById(claims.sub).select('+tokenVersion')
  if (!user || !user.isActive || user.tokenVersion !== claims.tv) throw new AppError('Invalid or revoked access token.', 401)
  req.auth = { id: user.id, role: user.role, account: user }
  next()
})
