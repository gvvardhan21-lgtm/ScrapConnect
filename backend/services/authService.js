import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'
import { env } from '../config/env.js'

function createToken(user) {
  return jwt.sign({ tv: user.tokenVersion }, env.jwtSecret, { subject: user.id, expiresIn: env.jwtExpiresIn, algorithm: 'HS256' })
}

async function ensureEmailAvailable(email) {
  if (await User.exists({ email: email.toLowerCase() })) throw new AppError('An account with this email already exists.', 409)
}

export async function registerCustomer(input) {
  const email = input.email.toLowerCase()
  await ensureEmailAvailable(email)
  const user = await User.create({ ...input, email, role: 'customer', verificationStatus: 'not-required' })
  return { account: user.toJSON(), token: createToken(user) }
}

export async function registerDealer(input) {
  const email = input.email.toLowerCase()
  await ensureEmailAvailable(email)
  const user = await User.create({ ...input, name: input.contactName, email, role: 'dealer', verificationStatus: 'pending' })
  return { account: user.toJSON(), token: createToken(user) }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +tokenVersion')
  if (!user || !user.isActive || !(await user.comparePassword(password))) throw new AppError('Invalid email or password.', 401)
  return { account: user.toJSON(), token: createToken(user) }
}

export async function logout(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } })
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password +tokenVersion')
  if (!user || !user.isActive) throw new AppError('Account not found.', 401)
  if (!(await user.comparePassword(currentPassword))) {
    // A password mismatch is a form error, not a revoked-authentication response.
    throw new AppError('Current password is incorrect.', 400)
  }
  if (await user.comparePassword(newPassword)) {
    throw new AppError('New password must be different from the current password.', 400)
  }

  user.password = newPassword
  user.tokenVersion = Number(user.tokenVersion || 0) + 1
  await user.save()
}
