import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/scrapconnect-test'
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-for-the-config-check'
const { classifyScrapImage } = await import('../services/aiClassificationService.js')
const originalFetch = global.fetch
afterEach(() => { global.fetch = originalFetch })

test('forwards image multipart to FastAPI and returns prediction', async () => {
  let initSeen
  global.fetch = async (_url, init) => { initSeen = init; return new Response(JSON.stringify({ category: 'metal', confidence: 91, probabilities: { metal: 91 } }), { status: 200 }) }
  const result = await classifyScrapImage({ buffer: Buffer.from([1,2,3]), mimetype: 'image/jpeg', originalname: 'scrap.jpg' })
  assert.equal(result.category, 'metal')
  assert.equal(initSeen.method, 'POST')
  assert.ok(initSeen.body instanceof FormData)
})

test('reports unavailable FastAPI with 503', async () => {
  global.fetch = async () => { throw new TypeError('network unavailable') }
  await assert.rejects(() => classifyScrapImage({ buffer: Buffer.from([1]), mimetype: 'image/jpeg', originalname: 'x.jpg' }), (error) => error.statusCode === 503)
})

test('reports timeout with 504', async () => {
  global.fetch = async () => { const error = new Error('timeout'); error.name = 'TimeoutError'; throw error }
  await assert.rejects(() => classifyScrapImage({ buffer: Buffer.from([1]), mimetype: 'image/jpeg', originalname: 'x.jpg' }), (error) => error.statusCode === 504)
})
