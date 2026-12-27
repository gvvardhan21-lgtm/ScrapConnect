import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import authenticate from '../middleware/authenticate.js'
import authRoutes from '../routes/authRoutes.js'
import { changePassword, login } from '../services/authService.js'
import { changePasswordSchema } from '../validation/authValidation.js'
import { env } from '../config/env.js'

const accountId = '507f1f77bcf86cd799439011'

function runSaveHooks(document) {
  return new Promise((resolve, reject) => {
    User.schema.s.hooks.execPre('save', document, [], error => error ? reject(error) : resolve())
  })
}

function queryFor(document) {
  return { select: async () => document }
}

test('change-password route requires authentication and is not role restricted', () => {
  const layer = authRoutes.stack.find(item => item.route?.path === '/change-password')
  assert.ok(layer)
  assert.equal(layer.route.methods.patch, true)
  assert.equal(layer.route.stack[0].handle, authenticate)
  assert.equal(layer.route.stack.some(item => item.handle.name === 'authorizeRoles'), false)
})

test('change-password schema validates required fields, policy and matching confirmation', () => {
  assert.equal(changePasswordSchema.validate({ currentPassword: 'Current1!', newPassword: 'FreshPass2!', confirmPassword: 'FreshPass2!' }).error, undefined)
  assert.match(changePasswordSchema.validate({ currentPassword: 'Current1!', newPassword: 'short', confirmPassword: 'short' }).error.message, /length|at least/i)
  assert.match(changePasswordSchema.validate({ currentPassword: 'Current1!', newPassword: 'FreshPass2!', confirmPassword: 'Different3!' }).error.message, /do not match/)
  assert.ok(changePasswordSchema.validate({ currentPassword: 'Current1!', newPassword: 'x'.repeat(73), confirmPassword: 'x'.repeat(73) }).error)
  assert.ok(changePasswordSchema.validate({ currentPassword: 'Current1!', newPassword: 'FreshPass2!', confirmPassword: 'FreshPass2!', role: 'admin' }).error)
})

test('customer, dealer, and admin can change password; new password is bcrypt hashed and sessions are revoked', async t => {
  const accounts = new Map()
  for (const [index, role] of ['customer', 'dealer', 'admin'].entries()) {
    const user = new User({ _id: `${accountId.slice(0, -1)}${index + 1}`, name: 'Test Account', email: `${role}@example.test`, role, password: await bcrypt.hash('CurrentPass1!', 12), tokenVersion: 4, isActive: true })
    user.save = async function saveWithSchemaHook() { await runSaveHooks(this) }
    accounts.set(String(user._id), user)
  }
  t.mock.method(User, 'findById', id => queryFor(accounts.get(String(id))))

  for (const user of accounts.values()) {
    await changePassword(String(user._id), { currentPassword: 'CurrentPass1!', newPassword: 'NewPassWord2!' })
    assert.equal(user.tokenVersion, 5)
    assert.notEqual(user.password, 'NewPassWord2!')
    assert.match(user.password, /^\$2[aby]\$/)
    assert.equal(await user.comparePassword('NewPassWord2!'), true)
    assert.equal(await user.comparePassword('CurrentPass1!'), false)
    assert.equal(user.toJSON().password, undefined)
    assert.equal(user.toJSON().tokenVersion, undefined)
  }
  const customer = [...accounts.values()].find(user => user.role === 'customer')
  t.mock.method(User, 'findOne', filter => queryFor([...accounts.values()].find(user => user.email === filter.email)))
  const loginResult = await login({ email: customer.email, password: 'NewPassWord2!' })
  assert.equal(loginResult.account.role, 'customer')
  assert.ok(loginResult.token)
  await assert.rejects(() => login({ email: customer.email, password: 'CurrentPass1!' }), /Invalid email or password/)
})

test('incorrect current password is rejected without changing password or token version', async t => {
  const user = new User({ _id: accountId, name: 'Test Account', email: 'test@example.test', role: 'customer', password: await bcrypt.hash('CurrentPass1!', 12), tokenVersion: 2, isActive: true })
  let saved = false
  user.save = async () => { saved = true }
  t.mock.method(User, 'findById', () => queryFor(user))
  await assert.rejects(() => changePassword(accountId, { currentPassword: 'WrongPass1!', newPassword: 'NewPassWord2!' }), /Current password is incorrect/)
  assert.equal(saved, false)
  assert.equal(user.tokenVersion, 2)
  assert.equal(await user.comparePassword('CurrentPass1!'), true)
})

test('new password must differ from current password', async t => {
  const user = new User({ _id: accountId, name: 'Test Account', email: 'test@example.test', role: 'customer', password: await bcrypt.hash('CurrentPass1!', 12), tokenVersion: 2, isActive: true })
  t.mock.method(User, 'findById', () => queryFor(user))
  await assert.rejects(() => changePassword(accountId, { currentPassword: 'CurrentPass1!', newPassword: 'CurrentPass1!' }), /different from the current password/)
})

test('unauthenticated requests are rejected by the existing authentication middleware', async () => {
  const error = await new Promise(resolve => authenticate({ headers: {} }, {}, resolve))
  assert.equal(error.statusCode, 401)
})

test('an access token with the old token version is rejected after password change', async t => {
  const token = jwt.sign({ tv: 4 }, env.jwtSecret, { subject: accountId, expiresIn: '1h', algorithm: 'HS256' })
  t.mock.method(User, 'findById', () => queryFor({ id: accountId, isActive: true, tokenVersion: 5 }))
  const error = await new Promise(resolve => authenticate({ headers: { authorization: `Bearer ${token}` } }, {}, resolve))
  assert.equal(error.statusCode, 401)
  assert.match(error.message, /revoked/)
})

test('an expired access token is rejected during session verification', async () => {
  const token = jwt.sign({ tv: 0 }, env.jwtSecret, { subject: accountId, expiresIn: -1, algorithm: 'HS256' })
  const error = await new Promise(resolve => authenticate({ headers: { authorization: `Bearer ${token}` } }, {}, resolve))
  assert.equal(error.statusCode, 401)
  assert.match(error.message, /expired/)
})

test('a revoked access token is rejected during session verification', async t => {
  const token = jwt.sign({ tv: 3 }, env.jwtSecret, { subject: accountId, expiresIn: '1h', algorithm: 'HS256' })
  t.mock.method(User, 'findById', () => queryFor({ id: accountId, isActive: true, tokenVersion: 4 }))
  const error = await new Promise(resolve => authenticate({ headers: { authorization: `Bearer ${token}` } }, {}, resolve))
  assert.equal(error.statusCode, 401)
  assert.match(error.message, /revoked/)
})
