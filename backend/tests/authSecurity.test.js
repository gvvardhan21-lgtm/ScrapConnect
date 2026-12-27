import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import jwt from 'jsonwebtoken'
import cloudinary from '../config/cloudinary.js'

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/scrapconnect-test'
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-for-the-config-check'

const { default: app } = await import('../app.js')
const { default: authRoutes } = await import('../routes/authRoutes.js')
const { default: authenticate } = await import('../middleware/authenticate.js')
const { default: errorHandler } = await import('../middleware/errorHandler.js')
const {
  AUTH_RATE_LIMITS,
  changePasswordRateLimiter,
  createRateLimiter,
  customerRegistrationRateLimiter,
  dealerRegistrationRateLimiter,
  loginRateLimiter,
} = await import('../middleware/rateLimit.js')
const { default: uploadClassificationImage, signatureValid } = await import('../middleware/uploadClassificationImage.js')
const { hasValidSignature } = await import('../middleware/uploadScrapImages.js')
const { default: User } = await import('../models/User.js')
const { default: Pickup } = await import('../models/Pickup.js')
const { logout } = await import('../services/authService.js')
const { deleteScrapImages } = await import('../services/cloudinaryService.js')
const { default: AppError } = await import('../utils/AppError.js')
const { env } = await import('../config/env.js')

function createMockRes() {
  const headers = {}
  return {
    headers,
    statusCode: 200,
    body: null,
    setHeader(name, value) { headers[name.toLowerCase()] = value },
    status(code) { this.statusCode = code; return this },
    json(payload) { this.body = payload; return this },
  }
}

function invokeMiddleware(middleware, req) {
  const res = createMockRes()
  let nextCalled = false
  let nextError
  middleware(req, res, (error) => {
    nextCalled = true
    nextError = error
  })
  return { res, nextCalled, nextError }
}

function requestJson(baseUrl, path, { method = 'POST', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    }, (res) => {
      let raw = ''
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: raw ? JSON.parse(raw) : null })
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body: raw })
        }
      })
    })
    req.on('error', reject)
    if (body !== undefined) req.write(JSON.stringify(body))
    req.end()
  })
}

test('auth routes attach dedicated rate limiters without restricting unrelated auth routes', () => {
  const routeFor = (path) => authRoutes.stack.find((layer) => layer.route?.path === path)?.route

  assert.equal(routeFor('/login').stack[0].handle, loginRateLimiter)
  assert.equal(routeFor('/register/customer').stack[0].handle, customerRegistrationRateLimiter)
  assert.equal(routeFor('/register/dealer').stack[0].handle, dealerRegistrationRateLimiter)

  const changePasswordStack = routeFor('/change-password').stack
  assert.equal(changePasswordStack[0].handle, authenticate)
  assert.equal(changePasswordStack[1].handle, changePasswordRateLimiter)

  assert.equal(routeFor('/me').stack.some((item) => item.handle === loginRateLimiter), false)
  assert.equal(routeFor('/logout').stack.some((item) => item.handle === loginRateLimiter), false)
})

test('rate limiter enforces configured limits, returns 429 with Retry-After, and resets after window', () => {
  let currentTime = 1_000_000
  const limiter = createRateLimiter({
    name: 'test-login',
    windowMs: AUTH_RATE_LIMITS.login.windowMs,
    max: AUTH_RATE_LIMITS.login.max,
    message: AUTH_RATE_LIMITS.login.message,
    now: () => currentTime,
  })

  for (let i = 0; i < 10; i += 1) {
    const { nextCalled, res } = invokeMiddleware(limiter, { ip: '192.0.2.10' })
    assert.equal(nextCalled, true)
    assert.equal(res.headers['ratelimit-limit'], '10')
  }

  const blocked = invokeMiddleware(limiter, { ip: '192.0.2.10' })
  assert.equal(blocked.nextCalled, false)
  assert.equal(blocked.res.statusCode, 429)
  assert.ok(Number(blocked.res.headers['retry-after']) >= 1)
  assert.equal(blocked.res.body.success, false)
  assert.equal(blocked.res.body.error.message, AUTH_RATE_LIMITS.login.message)
  assert.doesNotMatch(blocked.res.body.error.message, /email|account|password|user/i)

  // Another client IP is unaffected.
  const otherIp = invokeMiddleware(limiter, { ip: '192.0.2.11' })
  assert.equal(otherIp.nextCalled, true)

  // After the configured window elapses, the legitimate user can retry.
  currentTime += AUTH_RATE_LIMITS.login.windowMs + 1
  const afterWindow = invokeMiddleware(limiter, { ip: '192.0.2.10' })
  assert.equal(afterWindow.nextCalled, true)
})

test('password change rate limiter scopes attempts by authenticated user ID', () => {
  const userA = { auth: { id: '507f1f77bcf86cd799439011' }, ip: '198.51.100.1' }
  const userB = { auth: { id: '507f1f77bcf86cd799439012' }, ip: '198.51.100.1' }
  changePasswordRateLimiter.reset()

  for (let i = 0; i < 5; i += 1) {
    assert.equal(invokeMiddleware(changePasswordRateLimiter, userA).nextCalled, true)
  }

  const blockedA = invokeMiddleware(changePasswordRateLimiter, userA)
  assert.equal(blockedA.nextCalled, false)
  assert.equal(blockedA.res.statusCode, 429)

  // Different authenticated user on same NAT IP is not blocked.
  assert.equal(invokeMiddleware(changePasswordRateLimiter, userB).nextCalled, true)
  changePasswordRateLimiter.reset()
})

test('HTTP rate limiting protects login, customer register, and dealer register and ignores spoofed X-Forwarded-For', async () => {
  loginRateLimiter.reset()
  customerRegistrationRateLimiter.reset()
  dealerRegistrationRateLimiter.reset()

  assert.equal(app.get('trust proxy'), false)

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    // Login allows 10 attempts, blocks 11th even with spoofed X-Forwarded-For.
    for (let i = 0; i < 10; i += 1) {
      const response = await requestJson(baseUrl, '/api/auth/login', {
        headers: { 'X-Forwarded-For': `203.0.113.${i + 1}` },
        body: { email: 'invalid' },
      })
      assert.equal(response.status, 400)
    }
    const blockedLogin = await requestJson(baseUrl, '/api/auth/login', {
      headers: { 'X-Forwarded-For': '203.0.113.250' },
      body: { email: 'invalid' },
    })
    assert.equal(blockedLogin.status, 429)
    assert.ok(blockedLogin.headers['retry-after'])

    // Customer registration allows 5 attempts, blocks 6th.
    for (let i = 0; i < 5; i += 1) {
      const response = await requestJson(baseUrl, '/api/auth/register/customer', { body: {} })
      assert.equal(response.status, 400)
    }
    const blockedCustomer = await requestJson(baseUrl, '/api/auth/register/customer', { body: {} })
    assert.equal(blockedCustomer.status, 429)

    // Dealer registration allows 5 attempts, blocks 6th.
    for (let i = 0; i < 5; i += 1) {
      const response = await requestJson(baseUrl, '/api/auth/register/dealer', { body: {} })
      assert.equal(response.status, 400)
    }
    const blockedDealer = await requestJson(baseUrl, '/api/auth/register/dealer', { body: {} })
    assert.equal(blockedDealer.status, 429)

    // Unrelated route (/api/health) is not rate-limited by auth limiters.
    const health = await requestJson(baseUrl, '/api/health', { method: 'GET' })
    assert.equal(health.headers['ratelimit-limit'], undefined)
    assert.ok(health.status === 200 || health.status === 503)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    loginRateLimiter.reset()
    customerRegistrationRateLimiter.reset()
    dealerRegistrationRateLimiter.reset()
  }
})

test('JWT verification rejects wrong algorithm, malformed sub, and expired tokens', async () => {
  const validId = '507f1f77bcf86cd799439011'
  const wrongAlgToken = jwt.sign({ tv: 0 }, env.jwtSecret, { subject: validId, expiresIn: '1h', algorithm: 'HS512' })
  const badSubToken = jwt.sign({ tv: 0 }, env.jwtSecret, { subject: 'not-an-object-id', expiresIn: '1h', algorithm: 'HS256' })
  const expiredToken = jwt.sign({ tv: 0 }, env.jwtSecret, { subject: validId, expiresIn: -10, algorithm: 'HS256' })
  const noExpiryToken = jwt.sign({ tv: 0 }, env.jwtSecret, { subject: validId, algorithm: 'HS256' })

  for (const token of [wrongAlgToken, badSubToken, expiredToken, noExpiryToken]) {
    const error = await new Promise((resolve) => authenticate({ headers: { authorization: `Bearer ${token}` } }, {}, resolve))
    assert.equal(error.statusCode, 401)
  }

  const missingBearer = await new Promise((resolve) => authenticate({ headers: { authorization: 'Basic abc' } }, {}, resolve))
  assert.equal(missingBearer.statusCode, 401)
})

test('logout increments tokenVersion and invalidates previously issued tokens', async (t) => {
  const userId = '507f1f77bcf86cd799439011'
  let tokenVersion = 2
  t.mock.method(User, 'updateOne', async (filter, update) => {
    assert.deepEqual(filter, { _id: userId })
    assert.deepEqual(update, { $inc: { tokenVersion: 1 } })
    tokenVersion += 1
  })
  t.mock.method(User, 'findById', () => ({
    select: async () => ({ id: userId, role: 'customer', isActive: true, tokenVersion }),
  }))

  const token = jwt.sign({ tv: 2 }, env.jwtSecret, { subject: userId, expiresIn: '1h', algorithm: 'HS256' })
  await logout(userId)
  assert.equal(tokenVersion, 3)

  const error = await new Promise((resolve) => authenticate({ headers: { authorization: `Bearer ${token}` } }, {}, resolve))
  assert.equal(error.statusCode, 401)
  assert.match(error.message, /revoked/i)
})

test('Pickup JSON serialization strips OTP hash and internal tracking fields', () => {
  const pickup = new Pickup({
    listing: '507f1f77bcf86cd799439011',
    quotation: '507f1f77bcf86cd799439012',
    customer: '507f1f77bcf86cd799439013',
    dealer: '507f1f77bcf86cd799439014',
    scheduledFor: new Date(),
    agreedPricePerKg: 25,
    otpHash: '$2a$10$secretHashValue',
    otpAttempts: 3,
    otpLockedAt: new Date(),
    otpRegenerationCount: 4,
    otpRegenerationWindowStartedAt: new Date(),
  })

  const serialized = pickup.toJSON()
  assert.equal(serialized.otpHash, undefined)
  assert.equal(serialized.otpAttempts, undefined)
  assert.equal(serialized.otpLockedAt, undefined)
  assert.equal(serialized.otpRegenerationCount, undefined)
  assert.equal(serialized.otpRegenerationWindowStartedAt, undefined)
  assert.equal(serialized.__v, undefined)
})

test('image signature validators accept valid headers and reject empty, truncated, or spoofed buffers', () => {
  const validJpeg = { mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]) }
  const validPng = { mimetype: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]) }
  const validWebp = { mimetype: 'image/webp', buffer: Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary') }
  const spoofedJpeg = { mimetype: 'image/jpeg', buffer: Buffer.from('GIF89a') }
  const truncatedWebp = { mimetype: 'image/webp', buffer: Buffer.from('RIFF\x00\x00') }
  const emptyFile = { mimetype: 'image/png', buffer: Buffer.alloc(0) }

  for (const check of [signatureValid, hasValidSignature]) {
    assert.equal(check(validJpeg), true)
    assert.equal(check(validPng), true)
    assert.equal(check(validWebp), true)
    assert.equal(check(spoofedJpeg), false)
    assert.equal(check(truncatedWebp), false)
    assert.equal(check(emptyFile), false)
  }
})

test('uploadClassificationImage rejects unsupported MIME types and oversized files safely', async () => {
  const server = await new Promise((resolve) => {
    const instance = http.createServer((req, res) => {
      uploadClassificationImage(req, res, (error) => {
        if (error) {
          res.statusCode = error.statusCode || 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ success: false, error: { message: error.message } }))
          return
        }
        res.statusCode = 200
        res.end(JSON.stringify({ ok: true }))
      })
    }).listen(0, '127.0.0.1', () => resolve(instance))
  })
  const url = `http://127.0.0.1:${server.address().port}`

  try {
    const badMime = new FormData()
    badMime.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt')
    const badMimeRes = await fetch(url, { method: 'POST', body: badMime })
    assert.equal(badMimeRes.status, 400)

    const oversized = new FormData()
    const tooLarge = Buffer.alloc(8 * 1024 * 1024 + 1, 0xff)
    tooLarge[0] = 0xff; tooLarge[1] = 0xd8; tooLarge[2] = 0xff
    oversized.append('file', new Blob([tooLarge], { type: 'image/jpeg' }), 'big.jpg')
    const oversizedRes = await fetch(url, { method: 'POST', body: oversized })
    assert.equal(oversizedRes.status, 400)
    const oversizedBody = await oversizedRes.json()
    assert.match(oversizedBody.error.message, /8 MB/)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('errorHandler hides internal 500 details and stack traces outside development', () => {
  const originalEnv = process.env.NODE_ENV
  const originalConsoleError = console.error
  const logged = []
  console.error = (...args) => logged.push(args.join(' '))

  try {
    process.env.NODE_ENV = 'production'
    const res = createMockRes()
    errorHandler(new Error('Sensitive internal failure mongodb://user:secret@host/db'), {}, res, () => {})
    assert.equal(res.statusCode, 500)
    assert.equal(res.body.error.message, 'An unexpected server error occurred.')
    assert.equal(res.body.error.stack, undefined)
    assert.doesNotMatch(logged.join(' '), /secret/)

    // Operational AppError messages remain preserved.
    const opRes = createMockRes()
    errorHandler(new AppError('Image storage is temporarily unavailable.', 503), {}, opRes, () => {})
    assert.equal(opRes.statusCode, 503)
    assert.equal(opRes.body.error.message, 'Image storage is temporarily unavailable.')
    assert.equal(opRes.body.error.stack, undefined)
  } finally {
    process.env.NODE_ENV = originalEnv
    console.error = originalConsoleError
  }
})

test('cloudinaryService deleteScrapImages wraps SDK errors in safe 502 AppError', async (t) => {
  const cloudinaryConfig = await import('../config/cloudinary.js')
  if (!cloudinaryConfig.isCloudinaryConfigured) {
    // Test skipped when Cloudinary env vars are not present in isolated environment.
    return
  }
  t.mock.method(cloudinary.uploader, 'destroy', async () => {
    throw new Error('upstream credential error')
  })
  await assert.rejects(
    () => deleteScrapImages([{ publicId: 'scrapconnect/listings/sample' }]),
    (error) => error instanceof AppError && error.statusCode === 502 && !/credential/i.test(error.message),
  )
})
