/**
 * Lightweight, zero-dependency fixed-window rate limiter for authentication routes.
 *
 * Proxy handling:
 * - Relies on Express `req.ip` (socket remote address by default because `trust proxy`
 *   is left disabled in `app.js`). Arbitrary `X-Forwarded-For` headers are NOT trusted.
 * - Deployments behind a trusted reverse proxy must explicitly configure
 *   `app.set('trust proxy', <hop count or trusted subnet>)` rather than `true`.
 *
 * Multi-instance limitation:
 * - Counters are stored in process memory and reset on server restart; multi-instance
 *   deployments should back this with a shared store such as Redis.
 */

const DEFAULT_MAX_ENTRIES = 10_000
const DEFAULT_MESSAGE = 'Too many requests. Please wait before trying again.'

export const AUTH_RATE_LIMITS = Object.freeze({
  login: Object.freeze({
    name: 'auth-login',
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many sign-in attempts. Please wait before trying again.',
  }),
  customerRegister: Object.freeze({
    name: 'auth-register-customer',
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many registration attempts. Please wait before trying again.',
  }),
  dealerRegister: Object.freeze({
    name: 'auth-register-dealer',
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many registration attempts. Please wait before trying again.',
  }),
  changePassword: Object.freeze({
    name: 'auth-change-password',
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many password change attempts. Please wait before trying again.',
  }),
})

function defaultKeyGenerator(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown'
}

export function createRateLimiter({
  name = 'default',
  windowMs,
  max,
  message = DEFAULT_MESSAGE,
  keyGenerator = defaultKeyGenerator,
  maxEntries = DEFAULT_MAX_ENTRIES,
  now = () => Date.now(),
} = {}) {
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new TypeError('Rate limiter windowMs must be a positive integer.')
  }
  if (!Number.isInteger(max) || max <= 0) {
    throw new TypeError('Rate limiter max must be a positive integer.')
  }

  const hits = new Map()

  function pruneExpired(timestamp) {
    for (const [key, entry] of hits) {
      if (timestamp >= entry.resetAt) hits.delete(key)
    }
  }

  const sweepInterval = setInterval(() => pruneExpired(now()), windowMs)
  if (typeof sweepInterval.unref === 'function') sweepInterval.unref()

  function rateLimit(req, res, next) {
    const timestamp = now()
    const rawKey = keyGenerator(req)
    const bucketKey = `${name}:${String(rawKey || 'unknown')}`

    let entry = hits.get(bucketKey)
    if (!entry || timestamp >= entry.resetAt) {
      if (hits.size >= maxEntries) {
        pruneExpired(timestamp)
        if (hits.size >= maxEntries) {
          const oldestKey = hits.keys().next().value
          if (oldestKey !== undefined) hits.delete(oldestKey)
        }
      }
      entry = { count: 0, resetAt: timestamp + windowMs }
      hits.set(bucketKey, entry)
    }

    entry.count += 1
    const remaining = Math.max(0, max - entry.count)
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - timestamp) / 1000))

    res.setHeader('RateLimit-Limit', String(max))
    res.setHeader('RateLimit-Remaining', String(remaining))
    res.setHeader('RateLimit-Reset', String(resetSeconds))

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds))
      return res.status(429).json({
        success: false,
        error: { message },
      })
    }

    return next()
  }

  rateLimit.reset = () => hits.clear()
  return rateLimit
}

export const loginRateLimiter = createRateLimiter(AUTH_RATE_LIMITS.login)
export const customerRegistrationRateLimiter = createRateLimiter(AUTH_RATE_LIMITS.customerRegister)
export const dealerRegistrationRateLimiter = createRateLimiter(AUTH_RATE_LIMITS.dealerRegister)
export const changePasswordRateLimiter = createRateLimiter({
  ...AUTH_RATE_LIMITS.changePassword,
  keyGenerator: (req) => req.auth?.id || defaultKeyGenerator(req),
})
