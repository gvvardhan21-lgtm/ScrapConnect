import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/scrapconnect-test'
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-for-the-config-check'

const { createShutdownHandler, sanitizeErrorMessage, startServer } = await import('../server.js')

function createMockLogger() {
  return {
    infos: [],
    errors: [],
    info(message) { this.infos.push(message) },
    error(message) { this.errors.push(message) },
  }
}

function createMockServer() {
  const emitter = new EventEmitter()
  emitter.listening = true
  emitter.closeCalls = 0
  emitter.closeIdleCalls = 0
  emitter.close = (callback) => {
    emitter.closeCalls += 1
    emitter.listening = false
    callback()
  }
  emitter.closeIdleConnections = () => {
    emitter.closeIdleCalls += 1
  }
  return emitter
}

test('sanitizeErrorMessage redacts embedded MongoDB credentials', () => {
  const scrubbed = sanitizeErrorMessage(new Error('Failed connecting to mongodb+srv://admin:supersecret@cluster.example.net/db'))
  assert.doesNotMatch(scrubbed, /supersecret/)
  assert.match(scrubbed, /mongodb:\/\/\[redacted\]/)
})

test('MongoDB connection failure prevents HTTP server startup and exits non-zero', async () => {
  const logger = createMockLogger()
  const exitCodes = []
  let listenCalled = false

  const result = await startServer({
    connectDb: async () => { throw new Error('Connection refused mongodb://user:pass@127.0.0.1:27017/db') },
    disconnectDb: async () => {},
    appInstance: { listen: () => { listenCalled = true; return createMockServer() } },
    port: 5001,
    logger,
    exit: (code) => exitCodes.push(code),
    processRef: new EventEmitter(),
  })

  assert.equal(result, null)
  assert.equal(listenCalled, false)
  assert.deepEqual(exitCodes, [1])
  assert.equal(logger.errors.length, 1)
  assert.doesNotMatch(logger.errors[0], /pass/)
})

test('HTTP server starts listening only after MongoDB connection succeeds', async () => {
  const logger = createMockLogger()
  const events = []
  const processRef = new EventEmitter()
  let resolveDb
  const dbPromise = new Promise((resolve) => { resolveDb = resolve })

  const serverPromise = startServer({
    connectDb: () => {
      events.push('connect:start')
      return dbPromise.then(() => events.push('connect:done'))
    },
    disconnectDb: async () => { events.push('disconnect') },
    appInstance: {
      listen: (_port, onListening) => {
        events.push('listen')
        onListening?.()
        return createMockServer()
      },
    },
    port: 5002,
    logger,
    exit: () => {},
    processRef,
  })

  assert.deepEqual(events, ['connect:start'])
  resolveDb()
  const started = await serverPromise
  assert.ok(started?.server)
  assert.deepEqual(events, ['connect:start', 'connect:done', 'listen'])
  assert.equal(processRef.listenerCount('SIGINT'), 1)
  assert.equal(processRef.listenerCount('SIGTERM'), 1)
})

test('graceful shutdown closes HTTP server, disconnects MongoDB, and exits zero', async () => {
  const logger = createMockLogger()
  const server = createMockServer()
  const order = []
  const exitCodes = []

  const origClose = server.close.bind(server)
  server.close = (cb) => {
    order.push('http:close')
    origClose(cb)
  }

  const shutdown = createShutdownHandler({
    server,
    disconnectDb: async () => { order.push('db:disconnect') },
    logger,
    exit: (code) => {
      order.push(`exit:${code}`)
      exitCodes.push(code)
    },
  })

  const code = await shutdown('SIGTERM')
  assert.equal(code, 0)
  assert.equal(server.closeCalls, 1)
  assert.equal(server.closeIdleCalls, 1)
  assert.deepEqual(order, ['http:close', 'db:disconnect', 'exit:0'])
  assert.deepEqual(exitCodes, [0])
})

test('duplicate SIGINT and SIGTERM signals execute shutdown only once', async () => {
  const logger = createMockLogger()
  const server = createMockServer()
  let disconnectCalls = 0
  const exitCodes = []

  const shutdown = createShutdownHandler({
    server,
    disconnectDb: async () => {
      disconnectCalls += 1
      await new Promise((resolve) => setTimeout(resolve, 10))
    },
    logger,
    exit: (code) => exitCodes.push(code),
  })

  const first = shutdown('SIGINT')
  const second = shutdown('SIGTERM')
  const third = shutdown('SIGINT')

  const results = await Promise.all([first, second, third])
  assert.deepEqual(results, [0, 0, 0])
  assert.equal(server.closeCalls, 1)
  assert.equal(disconnectCalls, 1)
  assert.deepEqual(exitCodes, [0])
})

test('shutdown returns non-zero exit code when MongoDB disconnect fails', async () => {
  const logger = createMockLogger()
  const server = createMockServer()
  const exitCodes = []

  const shutdown = createShutdownHandler({
    server,
    disconnectDb: async () => { throw new Error('Disconnect failure') },
    logger,
    exit: (code) => exitCodes.push(code),
  })

  const code = await shutdown('SIGTERM')
  assert.equal(code, 1)
  assert.deepEqual(exitCodes, [1])
  assert.equal(logger.errors.length, 1)
})
