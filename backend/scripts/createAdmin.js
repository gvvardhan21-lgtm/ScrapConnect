import User from '../models/User.js'
import Joi from 'joi'
import { connectDatabase } from '../config/database.js'
import './loadEnv.js'

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env

const { error: emailError } = Joi.string().email().validate(ADMIN_EMAIL)
if (!ADMIN_NAME || !ADMIN_EMAIL || emailError || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 16 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
  console.error('Set ADMIN_NAME, a valid ADMIN_EMAIL, and an ADMIN_PASSWORD of 16–72 UTF-8 bytes before running npm run create-admin.')
  process.exit(1)
}

try {
  await connectDatabase()
  const email = ADMIN_EMAIL.trim().toLowerCase()
  if (await User.exists({ email })) throw new Error('An account with this email already exists.')
  const admin = await User.create({ name: ADMIN_NAME, email, password: ADMIN_PASSWORD, role: 'admin' })
  console.info(`Admin account created: ${admin.email}`)
} catch (error) {
  console.error(`Admin provisioning failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await User.db?.close()
}
