import path from 'node:path'
import { fileURLToPath } from 'node:url'
import app from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { env } from './config/env.js'

const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000

export function sanitizeErrorMessage(error) {
  const raw = error instanceof Error ? error.message : String(error || 'Unknown error')
  return raw.replace(/mongodb(?:\+srv)?:\/\/[^\s/]+/gi, 'mongodb://[redacted]')
}

function closeHttpServer(server) {
  if (!server || !server.listening) return Promise.resolve()
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) return reject(error)
      return resolve()
    })
    if (typeof server.closeIdleConnections === 'function') {
      server.closeIdleConnections()
    }
  })
}

export function createShutdownHandler({
  server = null,
  disconnectDb = disconnectDatabase,
  logger = console,
  exit = (code) => process.exit(code),
  timeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
} = {}) {
  let shutdownPromise = null

  return function shutdown(signal = 'SIGTERM', initialExitCode = 0) {
    if (shutdownPromise) {
      return shutdownPromise
    }

    shutdownPromise = (async () => {
      let exitCode = initialExitCode
      logger.info(`${signal} received. Starting graceful shutdown...`)

      const timer = setTimeout(() => {
        logger.error('Graceful shutdown timed out. Forcing exit.')
        exit(1)
      }, timeoutMs)
      if (typeof timer.unref === 'function') timer.unref()

      try {
        await closeHttpServer(server)
      } catch (error) {
        exitCode = 1
        logger.error(`Error closing HTTP server: ${sanitizeErrorMessage(error)}`)
      }

      try {
        await disconnectDb()
        logger.info('MongoDB connection closed.')
      } catch (error) {
        exitCode = 1
        logger.error(`Error closing MongoDB connection: ${sanitizeErrorMessage(error)}`)
      } finally {
        clearTimeout(timer)
      }

      exit(exitCode)
      return exitCode
    })()

    return shutdownPromise
  }
}

export async function startServer({
  connectDb = connectDatabase,
  disconnectDb = disconnectDatabase,
  appInstance = app,
  port = env.port,
  logger = console,
  exit = (code) => process.exit(code),
  processRef = process,
  shutdownTimeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS,
} = {}) {
  try {
    await connectDb()
    logger.info('MongoDB connection established.')
  } catch (error) {
    logger.error(`MongoDB connection failed: ${sanitizeErrorMessage(error)}`)
    exit(1)
    return null
  }

  const server = appInstance.listen(port, () => {
    logger.info(`ScrapConnect API listening on http://localhost:${port}`)
  })

  const shutdown = createShutdownHandler({
    server,
    disconnectDb,
    logger,
    exit,
    timeoutMs: shutdownTimeoutMs,
  })

  server.on('error', (error) => {
    logger.error(`HTTP server failed to start: ${sanitizeErrorMessage(error)}`)
    void shutdown('SERVER_ERROR', 1)
  })

  const onSigint = () => void shutdown('SIGINT')
  const onSigterm = () => void shutdown('SIGTERM')
  processRef.on('SIGINT', onSigint)
  processRef.on('SIGTERM', onSigterm)

  return { server, shutdown }
}

const isDirectExecution = Boolean(
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url),
)

if (isDirectExecution) {
  void startServer()
}
